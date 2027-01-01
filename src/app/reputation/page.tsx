"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getAddress, isAddress } from "viem";
import { useAccount } from "wagmi";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { Button, Field } from "@/components/ui";
import { WalletLabel } from "@/components/wallet-label";
import { errorText } from "@/lib/errors";
import type { ReputationCard } from "@/lib/reputation";
import { formatUsdc } from "@/lib/usdc";

export default function ReputationPage() {
  const { address } = useAccount();
  const [wallet, setWallet] = useState("");
  const [card, setCard] = useState<ReputationCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(true);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("wallet") ?? "";
    if (isAddress(query)) {
      setWallet(query);
      void load(query);
    }
  }, []);

  async function load(value: string) {
    if (!isAddress(value)) {
      setNotice("Enter a wallet address.");
      setCard(null);
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/reputation?wallet=${getAddress(value)}`);
      const data = (await response.json()) as { card?: ReputationCard | null; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not read reputation");
      setCard(data.card ?? null);
      const next = `${window.location.pathname}?wallet=${getAddress(value).toLowerCase()}`;
      window.history.replaceState(null, "", next);
    } catch (error) {
      setCard(null);
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!card) return;
    const url = `${window.location.origin}/reputation?wallet=${card.wallet}`;
    await navigator.clipboard.writeText(url);
    setNotice("Link copied. Anyone with it can read this record.");
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Reputation</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        A public record for any wallet. Wallet age is the time since the first public transaction. Completed release volume is read from the escrow contract. This page does not show email addresses.
      </p>

      {formOpen ? (
      <MaterialCard highlight className="mt-8">
        <div className="mb-4 flex justify-end">
          <CardClose onClose={() => setFormOpen(false)} />
        </div>
        <div className="grid gap-4">
          <Field label="Wallet" value={wallet} placeholder="0x…" onChange={(event) => setWallet(event.target.value.trim())} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button disabled={busy} onClick={() => void load(wallet)}>
              {busy ? "Reading Base Sepolia…" : "Read reputation"}
            </Button>
            {address ? (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setWallet(address);
                  void load(address);
                }}
              >
                Use connected wallet
              </Button>
            ) : null}
          </div>
        </div>
      </MaterialCard>
      ) : (
        <CardOpen label="Open reputation" onOpen={() => setFormOpen(true)} />
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {card ? (
        <MaterialCard className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Portable record</p>
          <p className="mt-2 text-lg font-semibold text-white">
            <WalletLabel address={card.wallet} savedName={card.name} />
          </p>
          <p className="mt-1 break-all text-sm text-zinc-400">{card.wallet}</p>
          <p className="mt-2 text-sm leading-6 text-zinc-300">{card.age.detail}</p>
          {card.onChain ? (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Stat className="col-span-2" label="USDC volume released to this wallet" value={formatUsdc(BigInt(card.onChain.releasedVolume))} accent />
              <Stat label="Wallet age" value={card.age.label} />
              <Stat label="Milestones released to this wallet" value={card.onChain.releasedCount} />
              <Stat label="Pacts as client" value={card.onChain.asClient.toString()} />
              <Stat label="Pacts as freelancer" value={card.onChain.asFreelancer.toString()} />
              <Stat label="Funded milestones" value={card.onChain.funded.toString()} />
              <Stat label="Awaiting release" value={card.onChain.submitted.toString()} />
              <Stat label="Released milestones" value={card.onChain.released.toString()} />
              <Stat label="Refunded milestones" value={card.onChain.refunded.toString()} />
              <Stat label="Disputed milestones" value={card.onChain.disputed.toString()} />
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Stat className="col-span-2" label="Wallet age" value={card.age.label} />
              </div>
              <p className="mt-4 text-sm leading-6 text-zinc-400">
                On-chain counters appear after the escrow contract is configured for this deployment. Saved agreements in this app are still listed below.
              </p>
            </>
          )}
          {card.onChain?.truncated ? (
            <p className="mt-4 text-sm text-zinc-400">Milestone counts cover the first 40 pacts. The release counter covers every release.</p>
          ) : null}
          <SavedAgreements key={card.wallet} card={card} />
          <Button className="mt-5" variant="ghost" onClick={() => void copyLink()}>
            Copy portable link
          </Button>
        </MaterialCard>
      ) : null}
    </main>
  );
}

type AgreementFilter = "all" | "client" | "freelancer";

const agreementFilters: { id: AgreementFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "client", label: "Client" },
  { id: "freelancer", label: "Freelancer" },
];

function SavedAgreements({ card }: { card: ReputationCard }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState<AgreementFilter>("all");
  const needle = query.trim().toLowerCase();
  const visible = card.agreements.filter((pact) => {
    if (filter !== "all" && pact.role !== filter) return false;
    if (!needle) return true;
    return pact.title.toLowerCase().includes(needle) || pact.role.includes(needle);
  });

  function search() {
    setQuery(draft);
    setOpen(true);
  }

  return (
    <div className="mt-6 border-t border-white/10 pt-4">
      <button
        type="button"
        className="flex w-full items-start justify-between gap-3 text-left"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="min-w-0">
          <span className="block text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Saved agreements</span>
          <span className="mt-2 block text-sm text-zinc-400">
            {`${card.saved.asClient} as client. ${card.saved.asFreelancer} as freelancer.`}
          </span>
        </span>
        <span className="shrink-0 text-xs font-semibold uppercase tracking-[0.14em] text-[#c6f000]">
          {open ? "Fold" : "Open"}
        </span>
      </button>
      <form
        className="mt-3 grid gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <Field
          label="Search agreements"
          value={draft}
          placeholder="Title or role"
          onChange={(event) => setDraft(event.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <Button type="submit" className="!w-full px-2">
            Search
          </Button>
          <Button
            type="button"
            variant="ghost"
            className={`!w-full px-2 ${filterOpen ? "!border-[#c6f000]/50 !text-[#c6f000]" : ""}`}
            aria-expanded={filterOpen}
            onClick={() => {
              setFilterOpen((value) => !value);
              setOpen(true);
            }}
          >
            Filter
          </Button>
        </div>
      </form>
      {filterOpen ? (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {agreementFilters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setFilter(item.id);
                setOpen(true);
              }}
              className={`inline-flex w-full items-center justify-center rounded-xl px-2 py-2 text-xs font-semibold ${filter === item.id ? "bg-[#c6f000] text-black" : "border border-white/15 bg-white/5 text-white"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
      {open ? (
        <div className="mt-3">
          {card.agreements.length === 0 ? (
            <p className="text-sm text-zinc-400">This wallet has no saved agreements in this app.</p>
          ) : visible.length === 0 ? (
            <p className="text-sm text-zinc-400">No agreements match this search or filter.</p>
          ) : (
            <ul className="grid gap-2">
              {visible.map((pact) => (
                <li key={`${pact.escrow}:${pact.id}`}>
                  <Link href={`/app/pacts/${pact.id}?escrow=${pact.escrow}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 px-4 py-3 text-sm hover:border-[#c6f000]/40">
                    <span className="min-w-0 truncate text-white">{pact.title}</span>
                    <span className="shrink-0 text-xs uppercase tracking-[0.14em] text-zinc-400">{pact.role}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value, accent = false, className = "" }: { label: string; value: string; accent?: boolean; className?: string }) {
  return (
    <div className={`flex min-h-[4.75rem] flex-col justify-between rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 ${className}`}>
      <p className={`break-all font-display text-2xl leading-none ${accent ? "text-[#c6f000]" : "text-white"}`}>{value}</p>
      <p className="mt-2 text-xs leading-4 text-zinc-400">{label}</p>
    </div>
  );
}
