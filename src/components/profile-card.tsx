"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useAccount, useDisconnect, useSignMessage } from "wagmi";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { Button, Field } from "@/components/ui";
import { lookupBasename, useBasename } from "@/components/wallet-label";
import { postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";
import { isEmail, shortAddress } from "@/lib/format";
import { signedBody } from "@/lib/sign";

export type WalletProfile = { name: string; email: string };

type ProfileState = {
  profile: WalletProfile | null;
  ready: boolean;
  editing: boolean;
  setEditing: (value: boolean) => void;
  setProfile: (profile: WalletProfile | null) => void;
  panelOpen: boolean;
  setPanelOpen: (value: boolean) => void;
};

const ProfileContext = createContext<ProfileState | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { address } = useAccount();
  const [profile, setProfile] = useState<WalletProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    if (!address) {
      setProfile(null);
      setReady(false);
      setEditing(false);
      setPanelOpen(false);
      return;
    }
    let cancelled = false;
    setReady(false);
    fetch(`/api/profile?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { profile?: WalletProfile | null } | null) => {
        if (cancelled) return;
        setProfile(data?.profile?.name || data?.profile?.email ? data.profile : null);
      })
      .catch(() => {
        if (!cancelled) setProfile(null);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [address]);

  return (
    <ProfileContext.Provider value={{ profile, ready, editing, setEditing, setProfile, panelOpen, setPanelOpen }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useWalletProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error("Wallet profile is unavailable");
  return value;
}

const profileDismissKey = (wallet: string) => `pactguard-profile-closed:${wallet.toLowerCase()}`;

export function ProfileCard() {
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { profile, ready, editing, setEditing, setProfile } = useWalletProfile();
  const basename = useBasename(address);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    setName(profile?.name ?? "");
    setEmail(profile?.email ?? "");
  }, [profile]);

  useEffect(() => {
    if (!address) {
      setClosed(false);
      return;
    }
    setClosed(window.localStorage.getItem(profileDismissKey(address)) === "1");
  }, [address]);

  function closeCard() {
    if (address) window.localStorage.setItem(profileDismissKey(address), "1");
    setClosed(true);
    setEditing(false);
    setNotice("");
  }

  function openCard() {
    if (address) window.localStorage.removeItem(profileDismissKey(address));
    setClosed(false);
  }

  async function save() {
    if (!address) return;
    const nextName = basename ? profile?.name?.trim() || "" : name.trim();
    const nextEmail = email.trim().toLowerCase();
    if (!nextName && !nextEmail) {
      setNotice("Add a name or an email.");
      return;
    }
    if (!isEmail(nextEmail)) {
      setNotice("Enter a valid email.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const payload = { name: nextName, email: nextEmail };
      const signed = await signedBody(signMessageAsync, "save-profile", address, payload);
      const saved = await postJson<{ profile: WalletProfile }>("/api/profile", { ...payload, ...signed });
      setProfile(saved.profile);
      setEditing(false);
      setNotice("");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  if (!address || !ready || (profile && !editing)) return null;
  if (closed && !editing) {
    return <CardOpen home={false} label="Add name and email" onOpen={openCard} />;
  }

  return (
    <MaterialCard compact className="mt-3 sm:mt-8">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Your name</p>
          <p className="mt-1 text-xs leading-5 text-zinc-400 sm:text-sm">
            {basename ? `${basename} is already on this wallet. Add an email if you want pact mail.` : "Add a name and email for later pacts."}
          </p>
        </div>
        <CardClose onClose={closeCard} />
      </div>
      <div className={`mt-3 grid gap-3 ${basename ? "" : "sm:grid-cols-2"}`}>
        {basename ? null : <Field label="Name" value={name} placeholder="Alex Rivera" onChange={(event) => setName(event.target.value)} />}
        <Field label="Email" value={email} type="email" placeholder="alex@example.com" onChange={(event) => setEmail(event.target.value)} />
      </div>
      <Button className="mt-3" disabled={busy} onClick={() => void save()}>
        {busy ? "Waiting for wallet…" : "Save profile"}
      </Button>
      {profile ? (
        <button type="button" className="mt-3 text-sm text-zinc-400 hover:text-white" onClick={() => setEditing(false)}>
          Cancel
        </button>
      ) : null}
      {notice ? <p className="mt-3 text-sm text-zinc-300">{notice}</p> : null}
    </MaterialCard>
  );
}

export function WalletProfilePanel() {
  const { address } = useAccount();
  const { disconnectAsync } = useDisconnect();
  const { signMessageAsync } = useSignMessage();
  const { profile, ready, panelOpen, setPanelOpen, setProfile } = useWalletProfile();
  const basename = useBasename(panelOpen ? address : null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [basenameReady, setBasenameReady] = useState(false);
  const [walletCopied, setWalletCopied] = useState(false);
  const [walletCopyFailed, setWalletCopyFailed] = useState(false);

  useEffect(() => {
    setName(profile?.name ?? "");
    setEmail(profile?.email ?? "");
    setNotice("");
    setWalletCopied(false);
    setWalletCopyFailed(false);
  }, [profile, panelOpen]);

  useEffect(() => {
    if (!panelOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPanelOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelOpen, setPanelOpen]);

  useEffect(() => {
    if (!panelOpen || !address) {
      setBasenameReady(false);
      return;
    }
    let cancelled = false;
    setBasenameReady(false);
    void lookupBasename(address).finally(() => {
      if (!cancelled) setBasenameReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [panelOpen, address]);

  async function save() {
    if (!address) return;
    const nextName = basename ? profile?.name?.trim() || "" : name.trim();
    const nextEmail = email.trim().toLowerCase();
    if (!nextName && !nextEmail) {
      setNotice("Add a name or an email.");
      return;
    }
    if (!isEmail(nextEmail)) {
      setNotice("Enter a valid email.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const payload = { name: nextName, email: nextEmail };
      const signed = await signedBody(signMessageAsync, "save-profile", address, payload);
      const saved = await postJson<{ profile: WalletProfile }>("/api/profile", { ...payload, ...signed });
      setProfile(saved.profile);
      setNotice("Profile saved.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    setLeaving(true);
    try {
      await disconnectAsync();
      setPanelOpen(false);
    } finally {
      setLeaving(false);
    }
  }

  async function copyWallet() {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setWalletCopied(true);
      setWalletCopyFailed(false);
      window.setTimeout(() => setWalletCopied(false), 1600);
    } catch {
      setWalletCopyFailed(true);
    }
  }

  if (!panelOpen || !address) return null;

  return (
    <div className="no-print fixed inset-0 z-[60]">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label="Back" onClick={() => setPanelOpen(false)} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-profile-title"
        className="absolute right-3 top-[calc(3.75rem+env(safe-area-inset-top))] w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl border border-white/10 bg-[#141816] p-4 shadow-[0_24px_80px_rgba(0,0,0,0.45)] sm:rounded-[22px] sm:p-5 md:right-6 md:top-[5.5rem]"
      >
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm font-semibold text-white hover:bg-white/10"
          onClick={() => setPanelOpen(false)}
        >
          Back
        </button>
        <p id="wallet-profile-title" className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
          Profile
        </p>
        <button
          type="button"
          className="mt-2 inline-flex max-w-full items-center gap-2 text-left text-sm text-zinc-300 hover:text-white"
          onClick={() => void copyWallet()}
          aria-label={walletCopied ? "Wallet copied" : "Copy wallet"}
          title="Copy wallet"
        >
          <span className="break-all">{shortAddress(address)}</span>
          <span className="shrink-0 text-xs text-zinc-500">{walletCopied ? "Copied" : "Copy"}</span>
        </button>
        {walletCopyFailed ? <p className="mt-1 break-all text-xs text-zinc-400">{address}</p> : null}
        {!basenameReady ? (
          <p className="mt-3 text-sm text-zinc-400">Reading the profile…</p>
        ) : basename ? (
          <p className="mt-3 text-lg font-semibold text-white">{basename}</p>
        ) : (
          <div className="mt-4 grid gap-4">
            <Field label="Name" value={name} placeholder="Alex Rivera" onChange={(event) => setName(event.target.value)} />
          </div>
        )}
        {basenameReady ? (
          <div className="mt-4">
            <Field label="Email" value={email} type="email" placeholder="alex@example.com" onChange={(event) => setEmail(event.target.value)} />
          </div>
        ) : null}
        <Button className="mt-4" disabled={busy || !ready} onClick={() => void save()}>
          {busy ? "Waiting for wallet…" : "Save profile"}
        </Button>
        {notice ? <p className="mt-3 text-sm text-zinc-300">{notice}</p> : null}
        <div className="mt-5 border-t border-white/10 pt-4">
          <Button className="w-full" variant="ghost" disabled={leaving} onClick={() => void leave()}>
            {leaving ? "Disconnecting…" : "Disconnect"}
          </Button>
        </div>
      </div>
    </div>
  );
}
