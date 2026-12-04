"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { erc20Abi } from "viem";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { Mark } from "@/components/mark";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { IconBadge } from "@/components/ui";
import { MILESTONE_STATUS, pactEscrowAbi } from "@/lib/abi";
import { escrowAddress, usdcAddress, ZERO_ADDRESS } from "@/lib/config";
import { ProfileCard } from "@/components/profile-card";
import { shortAddress, sameAddress, partyLine } from "@/lib/format";
import { asChainPact } from "@/lib/pact-view";
import { formatUsdc } from "@/lib/usdc";
import { duty, partyOpen } from "@/lib/duty";

type StoredPact = {
  id: number;
  title: string;
  summary: string;
  client: string;
  freelancer: string;
  clientName: string;
  freelancerName: string;
};

export default function AppHomePage() {
  const { address, isConnected } = useAccount();
  const escrow = escrowAddress();
  const token = usdcAddress();
  const [records, setRecords] = useState<StoredPact[]>([]);

  const partyQuery = useReadContract({
    address: escrow ?? ZERO_ADDRESS,
    abi: pactEscrowAbi,
    functionName: "getPartyPacts",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(escrow && address) },
  });

  const ids = partyQuery.data ?? [];
  const details = useReadContracts({
    contracts: ids.map((id) => ({
      address: escrow ?? ZERO_ADDRESS,
      abi: pactEscrowAbi,
      functionName: "getPact" as const,
      args: [id] as const,
    })),
    query: { enabled: Boolean(escrow && ids.length > 0) },
  });

  const releasedCount = useReadContract({
    address: escrow ?? ZERO_ADDRESS,
    abi: pactEscrowAbi,
    functionName: "releasedCount",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(escrow && address) },
  });

  const releasedVolume = useReadContract({
    address: escrow ?? ZERO_ADDRESS,
    abi: pactEscrowAbi,
    functionName: "releasedVolume",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(escrow && address) },
  });

  const balance = useReadContract({
    address: token,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    fetch(`/api/pacts?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : { pacts: [] }))
      .then((data: { pacts?: StoredPact[] }) => {
        if (!cancelled) setRecords(data.pacts ?? []);
      })
      .catch(() => {
        if (!cancelled) setRecords([]);
      });
    return () => {
      cancelled = true;
    };
  }, [address]);

  if (!isConnected || !address) {
    return (
      <main className="mx-auto max-w-5xl px-4 pt-8 pb-16 text-center sm:px-5 md:pt-16 md:pb-20">
        <h1 className="font-display text-[clamp(3rem,14vw,6rem)] uppercase leading-none text-white">Connect</h1>
        <p className="mx-auto mt-5 max-w-xl text-xl font-semibold text-white sm:text-2xl">Open a wallet to fund, deliver, and release escrow.</p>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-zinc-400">
          PactGuard on Base Sepolia. The review is advisory. Only the client releases a milestone.
        </p>
        <div className="mt-10 grid gap-4 text-left md:grid-cols-2">
          <MaterialCard>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Wallet</p>
            <p className="mt-1 text-lg font-semibold">Browser wallet</p>
            <div className="py-8">
              <IconBadge>
                <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <rect x="3" y="6" width="18" height="12" rx="2" />
                  <path d="M3 10h18" />
                </svg>
              </IconBadge>
              <p className="mt-4 text-center text-sm text-zinc-400">Use the wallet that will act as client or freelancer.</p>
            </div>
            <WalletButton className="w-full" />
          </MaterialCard>
          <MaterialCard highlight>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">What stays locked</p>
            <p className="mt-1 text-lg font-semibold">Milestone USDC</p>
            <div className="py-8">
              <IconBadge>
                <Mark className="h-10 w-10" />
              </IconBadge>
              <p className="mt-4 text-center text-sm text-zinc-300">
                Funds leave escrow when the client releases, refunds an unsubmitted milestone, or a dispute freezes them.
              </p>
            </div>
          </MaterialCard>
        </div>
      </main>
    );
  }

  const stored = new Map(records.map((record) => [record.id, record]));

  return (
    <main className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-5 md:pb-20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Agreements</h1>
          <p className="mt-3 break-words text-sm text-zinc-400">
            {shortAddress(address)} · {balance.data !== undefined ? `${formatUsdc(balance.data)} USDC` : "Reading USDC balance"} · Base Sepolia
          </p>
        </div>
        <Link href="/app/new" className="rounded-xl bg-[#c6f000] px-4 py-3 text-center text-sm font-semibold text-black sm:shrink-0">
          New pact
        </Link>
      </div>
      <ProfileCard />

      {!escrow ? (
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold">Escrow contract is not configured</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Deploy PactEscrow to Base Sepolia and set NEXT_PUBLIC_ESCROW_ADDRESS. The agreement form is still available so you can review the flow.
          </p>
        </MaterialCard>
      ) : (
        <MaterialCard highlight className="mt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">On-chain reputation</p>
          <div className="mt-4 grid gap-6 sm:grid-cols-2">
            <div>
              <p className="font-display text-3xl text-white sm:text-4xl">{releasedCount.data?.toString() ?? "0"}</p>
              <p className="mt-1 text-sm text-zinc-400">Milestones released to this wallet</p>
            </div>
            <div>
              <p className="break-all font-display text-3xl text-[#c6f000] sm:text-4xl">{formatUsdc(releasedVolume.data ?? 0n)}</p>
              <p className="mt-1 text-sm text-zinc-400">USDC volume released to this wallet</p>
            </div>
          </div>
          {address ? (
            <Link href={`/reputation?wallet=${address}`} className="mt-5 inline-flex text-sm font-semibold text-[#c6f000]">
              Open the portable record
            </Link>
          ) : null}
        </MaterialCard>
      )}

      <div className="mt-6 grid gap-4">
        {escrow && partyQuery.isLoading ? <p className="text-sm text-zinc-400">Reading Base Sepolia…</p> : null}
        {escrow && !partyQuery.isLoading && ids.length === 0 ? (
          <MaterialCard>
            <p className="text-lg font-semibold">No pacts for this wallet yet</p>
            <p className="mt-2 text-sm text-zinc-400">Create one as the client, or wait for a client to name this address as the freelancer.</p>
          </MaterialCard>
        ) : null}
        {ids.map((id, index) => {
          const rowResult = details.data?.[index]?.result;
          const row = rowResult ? asChainPact(rowResult) : undefined;
          const record = stored.get(Number(id));
          const title = record?.title || `Pact #${id.toString()}`;
          const role = row && sameAddress(row.client, address) ? "Client" : "Freelancer";
          const counterparty =
            role === "Client"
              ? partyLine(record?.freelancerName, row?.freelancer ?? record?.freelancer ?? "")
              : partyLine(record?.clientName, row?.client ?? record?.client ?? "");
          const isClient = role === "Client";
          const next = row?.statuses
            .map((status, milestoneIndex) => {
              const text = duty(Number(status), isClient, !isClient);
              return text ? `Milestone ${milestoneIndex + 1}: ${text}` : null;
            })
            .find((text) => text && !text.includes("Waiting"));
          const waiting = row?.statuses
            .map((status, milestoneIndex) => {
              const text = duty(Number(status), isClient, !isClient);
              return text ? `Milestone ${milestoneIndex + 1}: ${text}` : null;
            })
            .find(Boolean);
          const locked = row
            ? row.amounts.reduce((total, amount, milestoneIndex) => {
                const status = Number(row.statuses[milestoneIndex]);
                return status === 1 || status === 2 || status === 5 ? total + amount : total;
              }, 0n)
            : 0n;
          return (
            <Link key={id.toString()} href={`/app/pacts/${id.toString()}`}>
              <MaterialCard className="transition hover:border-[#c6f000]/40">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">{role}</p>
                    <p className="mt-1 text-xl font-semibold">{title}</p>
                    {counterparty ? (
                      <p className="mt-1 text-sm text-zinc-400">
                        {role === "Client" ? "Freelancer" : "Client"} {counterparty}
                        {partyOpen(row?.statuses, role === "Client" ? "freelancer" : "client") ? (
                          <span className="ml-2 rounded-full bg-[#c6f000]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c6f000]">Open</span>
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-sm text-[#c6f000]">{formatUsdc(locked)} USDC locked</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {row?.statuses.map((status, milestoneIndex) => (
                    <span key={milestoneIndex} className="rounded-full bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
                      {milestoneIndex + 1}. {MILESTONE_STATUS[Number(status)] ?? "Unknown"}
                    </span>
                  ))}
                </div>
                {next || waiting ? <p className="mt-4 text-sm text-[#c6f000]">{next || waiting}</p> : null}
              </MaterialCard>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
