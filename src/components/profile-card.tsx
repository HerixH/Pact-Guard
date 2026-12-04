"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useAccount, useSignMessage } from "wagmi";
import { MaterialCard } from "@/components/material-card";
import { Button, Field } from "@/components/ui";
import { postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";
import { isEmail } from "@/lib/format";
import { signedBody } from "@/lib/sign";

export type WalletProfile = { name: string; email: string };

type ProfileState = {
  profile: WalletProfile | null;
  ready: boolean;
  editing: boolean;
  setEditing: (value: boolean) => void;
  setProfile: (profile: WalletProfile | null) => void;
};

const ProfileContext = createContext<ProfileState | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { address } = useAccount();
  const [profile, setProfile] = useState<WalletProfile | null>(null);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!address) {
      setProfile(null);
      setReady(false);
      setEditing(false);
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

  return <ProfileContext.Provider value={{ profile, ready, editing, setEditing, setProfile }}>{children}</ProfileContext.Provider>;
}

export function useWalletProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error("Wallet profile is unavailable");
  return value;
}

export function ProfileCard() {
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { profile, ready, editing, setEditing, setProfile } = useWalletProfile();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(profile?.name ?? "");
    setEmail(profile?.email ?? "");
  }, [profile]);

  async function save() {
    if (!address) return;
    const nextName = name.trim();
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

  return (
    <MaterialCard className="mt-8">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Your name</p>
      <p className="mt-2 text-sm leading-6 text-zinc-400">
        This wallet can carry a name and an email. Later pacts can reuse them. Mail goes out only when this deployment has a mail provider.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Name" value={name} placeholder="Alex Rivera" onChange={(event) => setName(event.target.value)} />
        <Field label="Email" value={email} type="email" placeholder="alex@example.com" onChange={(event) => setEmail(event.target.value)} />
      </div>
      <Button className="mt-4" disabled={busy} onClick={() => void save()}>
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
