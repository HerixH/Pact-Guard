"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { erc20Abi } from "viem";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { Mark } from "@/components/mark";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { CardClose, CardOpen } from "@/components/card-close";
import { Button, Field, IconBadge } from "@/components/ui";
import { MILESTONE_STATUS, pactEscrowAbi } from "@/lib/abi";
import { escrowAddress, escrowCanResubmit, isUnenforceableEscrow, knownEscrowAddresses, pactHref, usdcAddress, ZERO_ADDRESS } from "@/lib/config";
import { ProfileCard } from "@/components/profile-card";
import { WalletLabel } from "@/components/wallet-label";
import { sameAddress, partyLine } from "@/lib/format";
import { asChainPact } from "@/lib/pact-view";
import { formatUsdc } from "@/lib/usdc";
import { duty, partyOpen } from "@/lib/duty";
import { PactCardTimer } from "@/components/pact-timer";

type StoredPact = {
  id: number;
  escrow: string;
  title: string;
  summary: string;
  client: string;
  freelancer: string;
  clientName: string;
  freelancerName: string;
};

export default function AppHomePage() {
  const { address } = useAccount();
  const escrow = escrowAddress();
  const token = usdcAddress();
  const [records, setRecords] = useState<StoredPact[]>([]);
  const [listOpen, setListOpen] = useState(true);
  const [closedOpen, setClosedOpen] = useState(false);
  const [reputationOpen, setReputationOpen] = useState(true);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState<PactFilter>("all");

  const escrows = knownEscrowAddresses();
  const partyQueries = useReadContracts({
    contracts: escrows.map((item) => ({
      address: item,
      abi: pactEscrowAbi,
      functionName: "getPartyPacts" as const,
      args: address ? ([address] as const) : undefined,
    })),
    query: { enabled: Boolean(escrows.length > 0 && address) },
  });

  const refs = escrows.flatMap((item, index) => {
    const ids = partyQueries.data?.[index]?.result ?? [];
    return ids.map((id) => ({ id, escrow: item }));
  });
  const details = useReadContracts({
    contracts: refs.map((item) => ({
      address: item.escrow,
      abi: pactEscrowAbi,
      functionName: "getPact" as const,
      args: [item.id] as const,
    })),
    query: { enabled: refs.length > 0 },
  });

  const releaseReads = useReadContracts({
    contracts: escrows.flatMap((item) => [
      { address: item, abi: pactEscrowAbi, functionName: "releasedCount" as const, args: address ? ([address] as const) : undefined },
      { address: item, abi: pactEscrowAbi, functionName: "releasedVolume" as const, args: address ? ([address] as const) : undefined },
    ]),
    query: { enabled: Boolean(escrows.length > 0 && address) },
  });
  const releasedCount = {
    data: releaseReads.data?.reduce((total, item, index) => (index % 2 === 0 && typeof item.result === "bigint" ? total + item.result : total), 0n),
  };
  const releasedVolume = {
    data: releaseReads.data?.reduce((total, item, index) => (index % 2 === 1 && typeof item.result === "bigint" ? total + item.result : total), 0n),
  };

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

  if (!address) {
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
            <div className="py-4 sm:py-8">
              <IconBadge>
                <svg viewBox="0 0 24 24" className="h-7 w-7 sm:h-9 sm:w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
                  <rect x="3" y="6" width="18" height="12" rx="2" />
                  <path d="M3 10h18" />
                </svg>
              </IconBadge>
              <p className="mt-3 text-center text-sm text-zinc-400 sm:mt-4">Use the wallet that will act as client or freelancer.</p>
            </div>
            <WalletButton className="w-full" />
          </MaterialCard>
          <MaterialCard highlight>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">What stays locked</p>
            <p className="mt-1 text-lg font-semibold">Milestone USDC</p>
            <div className="py-4 sm:py-8">
              <IconBadge>
                <Mark className="h-8 w-8 sm:h-10 sm:w-10" />
              </IconBadge>
              <p className="mt-3 text-center text-sm text-zinc-300 sm:mt-4">
                Funds leave escrow when the client releases or refunds, or when a dispute or a missing response times out and the USDC returns to the client.
              </p>
            </div>
          </MaterialCard>
        </div>
      </main>
    );
  }

  const stored = new Map(records.map((record) => [`${record.escrow}:${record.id}`, record]));

  return (
    <main className="mx-auto max-w-6xl px-4 pt-4 pb-8 sm:px-5 sm:pt-8 md:pb-20">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(1.75rem,8vw,4.5rem)] uppercase leading-none text-white">Agreements</h1>
          <p className="mt-2 break-words text-xs text-zinc-400 sm:mt-3 sm:text-sm">
            <WalletLabel address={address} /> · {balance.data !== undefined ? `${formatUsdc(balance.data)} USDC` : "Reading USDC balance"} · Base Sepolia
          </p>
        </div>
        <Link href="/app/new" className="shrink-0 rounded-xl bg-[#c6f000] px-3 py-2 text-center text-sm font-semibold text-black sm:px-4 sm:py-3">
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
      ) : reputationOpen ? (
        <MaterialCard highlight compact className="mt-3 sm:mt-8">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">On-chain reputation</p>
            <CardClose onClose={() => setReputationOpen(false)} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:gap-6">
            <div className="min-w-0">
              <p className="font-display text-2xl text-white sm:text-4xl">{releasedCount.data?.toString() ?? "0"}</p>
              <p className="mt-1 text-xs leading-4 text-zinc-400 sm:text-sm">Milestones released</p>
            </div>
            <div className="min-w-0">
              <p className="break-all font-display text-2xl text-[#c6f000] sm:text-4xl">{formatUsdc(releasedVolume.data ?? 0n)}</p>
              <p className="mt-1 text-xs leading-4 text-zinc-400 sm:text-sm">USDC released</p>
            </div>
          </div>
          {address ? (
            <Link href={`/reputation?wallet=${address}`} className="mt-3 inline-flex text-sm font-semibold text-[#c6f000] sm:mt-5">
              Open the portable record
            </Link>
          ) : null}
        </MaterialCard>
      ) : (
        <CardOpen home={false} label="Open reputation" onOpen={() => setReputationOpen(true)} />
      )}

      <PactList
        address={address}
        escrowReady={Boolean(escrow)}
        loading={Boolean(escrow && partyQueries.isLoading)}
        refs={refs}
        details={details.data}
        stored={stored}
        listOpen={listOpen}
        closedOpen={closedOpen}
        draft={draft}
        query={query}
        filterOpen={filterOpen}
        filter={filter}
        onDraft={setDraft}
        onSearch={() => {
          setQuery(draft);
          setListOpen(true);
          if (draft.trim()) setClosedOpen(true);
        }}
        onToggleFilter={() => setFilterOpen((value) => !value)}
        onFilter={(value) => {
          setFilter(value);
          setListOpen(true);
          if (value === "disputed") setClosedOpen(true);
        }}
        onToggleList={() => setListOpen((value) => !value)}
        onToggleClosed={() => setClosedOpen((value) => !value)}
      />
    </main>
  );
}

type PactFilter = "all" | "client" | "freelancer" | "disputed";

const pactFilters: { id: PactFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "client", label: "Client" },
  { id: "freelancer", label: "Freelancer" },
  { id: "disputed", label: "Disputed" },
];

function PactList({
  address,
  escrowReady,
  loading,
  refs,
  details,
  stored,
  listOpen,
  closedOpen,
  draft,
  query,
  filterOpen,
  filter,
  onDraft,
  onSearch,
  onToggleFilter,
  onFilter,
  onToggleList,
  onToggleClosed,
}: {
  address: `0x${string}`;
  escrowReady: boolean;
  loading: boolean;
  refs: readonly { id: bigint; escrow: `0x${string}` }[];
  details: readonly { result?: unknown }[] | undefined;
  stored: Map<string, StoredPact>;
  listOpen: boolean;
  closedOpen: boolean;
  draft: string;
  query: string;
  filterOpen: boolean;
  filter: PactFilter;
  onDraft: (value: string) => void;
  onSearch: () => void;
  onToggleFilter: () => void;
  onFilter: (value: PactFilter) => void;
  onToggleList: () => void;
  onToggleClosed: () => void;
}) {
  const needle = query.trim().toLowerCase();
  const rows = refs.map((item, index) => {
    const id = item.id;
    const rowResult = details?.[index]?.result;
    const row = rowResult ? asChainPact(rowResult as Parameters<typeof asChainPact>[0]) : undefined;
    const record = stored.get(`${item.escrow.toLowerCase()}:${Number(id)}`);
    const title = record?.title || `Pact #${id.toString()}`;
    const role = row && sameAddress(row.client, address) ? "Client" : "Freelancer";
    const counterparty =
      role === "Client"
        ? partyLine(record?.freelancerName, row?.freelancer ?? record?.freelancer ?? "")
        : partyLine(record?.clientName, row?.client ?? record?.client ?? "");
    const statuses = row?.statuses.map((status) => MILESTONE_STATUS[Number(status)] ?? "Unknown") ?? [];
    const disputed = row?.statuses.some((status) => Number(status) === 5) ?? false;
    const settled = Boolean(row?.statuses.length) && row!.statuses.every((status) => {
      const value = Number(status);
      return value === 3 || value === 4;
    });
    const stale = isUnenforceableEscrow(item.escrow) && disputed;
    const closed = settled || stale;
    return { id, escrow: item.escrow, row, title, role, counterparty, statuses, disputed, closed };
  });
  const visible = rows.filter((item) => {
    if (filter === "client" && item.role !== "Client") return false;
    if (filter === "freelancer" && item.role !== "Freelancer") return false;
    if (filter === "disputed" && !item.disputed) return false;
    if (!needle) return true;
    const haystack = [item.title, item.role, item.counterparty, ...item.statuses].join(" ").toLowerCase();
    return haystack.includes(needle);
  });
  const openRows = visible.filter((item) => !item.closed);
  const closedRows = visible.filter((item) => item.closed);
  const showClosed = closedOpen;

  return (
    <div className="mt-6 grid gap-2">
      {escrowReady && refs.length > 0 ? (
        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Pacts</p>
            {listOpen ? (
              <CardClose onClose={onToggleList} />
            ) : (
              <button
                type="button"
                className="text-xs font-semibold uppercase tracking-[0.14em] text-[#c6f000]"
                onClick={onToggleList}
              >
                Open
              </button>
            )}
          </div>
          {listOpen ? (
            <>
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              onSearch();
            }}
          >
            <Field
              label="Search pacts"
              value={draft}
              placeholder="Title, wallet, or status"
              onChange={(event) => onDraft(event.target.value)}
            />
            <div className={`grid gap-2 ${closedRows.length > 0 ? "grid-cols-3" : "grid-cols-2"}`}>
              <Button type="submit" className="!w-full px-2">
                Search
              </Button>
              <Button
                type="button"
                variant="ghost"
                className={`!w-full px-2 ${filterOpen ? "!border-[#c6f000]/50 !text-[#c6f000]" : ""}`}
                aria-expanded={filterOpen}
                onClick={onToggleFilter}
              >
                Filter
              </Button>
              {closedRows.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  className={`!w-full px-2 ${showClosed ? "!border-[#c6f000]/50 !text-[#c6f000]" : ""}`}
                  aria-pressed={showClosed}
                  onClick={onToggleClosed}
                >
                  {showClosed ? "Close" : `Closed ${closedRows.length}`}
                </Button>
              ) : null}
            </div>
          </form>
          {filterOpen ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {pactFilters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onFilter(item.id)}
                  className={`inline-flex w-full items-center justify-center rounded-xl px-2 py-2 text-xs font-semibold ${filter === item.id ? "bg-[#c6f000] text-black" : "border border-white/15 bg-white/5 text-white"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
            </>
          ) : null}
        </div>
      ) : null}

      {escrowReady && loading ? <p className="text-sm text-zinc-400">Reading Base Sepolia…</p> : null}
      {escrowReady && !loading && refs.length === 0 ? (
        <MaterialCard>
          <p className="text-lg font-semibold">No pacts for this wallet yet</p>
          <p className="mt-2 text-sm text-zinc-400">Create one as the client, or wait for a client to name this address as the freelancer.</p>
        </MaterialCard>
      ) : null}
      {listOpen && escrowReady && !loading && refs.length > 0 && visible.length === 0 ? (
        <p className="text-sm text-zinc-400">No pacts match this search or filter.</p>
      ) : null}
      {listOpen
        ? openRows.map((item) => <PactRow key={`${item.escrow}:${item.id.toString()}`} item={item} />)
        : null}
      {listOpen && showClosed
        ? closedRows.map((item) => <PactRow key={`${item.escrow}:${item.id.toString()}`} item={item} />)
        : null}
    </div>
  );
}

type PactRowItem = {
  id: bigint;
  escrow: `0x${string}`;
  row?: ReturnType<typeof asChainPact>;
  title: string;
  role: string;
  counterparty: string;
  statuses: string[];
};

function PactRow({ item }: { item: PactRowItem }) {
  const isClient = item.role === "Client";
  const next = item.row?.statuses
    .map((status, milestoneIndex) => {
      const text = duty(Number(status), isClient, !isClient, !isUnenforceableEscrow(item.escrow), escrowCanResubmit(item.escrow));
      return text ? `Milestone ${milestoneIndex + 1}: ${text}` : null;
    })
    .find((text) => text && !text.includes("Waiting"));
  const waiting = item.row?.statuses
    .map((status, milestoneIndex) => {
      const text = duty(Number(status), isClient, !isClient, !isUnenforceableEscrow(item.escrow), escrowCanResubmit(item.escrow));
      return text ? `Milestone ${milestoneIndex + 1}: ${text}` : null;
    })
    .find(Boolean);
  const locked = item.row
    ? item.row.amounts.reduce((total, amount, milestoneIndex) => {
        const status = Number(item.row?.statuses[milestoneIndex]);
        return status === 1 || status === 2 || status === 5 ? total + amount : total;
      }, 0n)
    : 0n;
  return (
    <Link href={pactHref(item.id.toString(), item.escrow)}>
      <MaterialCard compact className="transition hover:border-[#c6f000]/40">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">{item.role}</p>
            <p className="mt-0.5 truncate text-sm font-semibold sm:text-base">{item.title}</p>
            {item.counterparty ? (
              <p className="mt-0.5 truncate text-xs text-zinc-400">
                {item.role === "Client" ? "Freelancer" : "Client"} {item.counterparty}
                {partyOpen(item.row?.statuses, item.role === "Client" ? "freelancer" : "client", escrowCanResubmit(item.escrow)) ? (
                  <span className="ml-2 rounded-full bg-[#c6f000]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c6f000]">Open</span>
                ) : null}
              </p>
            ) : null}
          </div>
          <p className="shrink-0 text-xs text-[#c6f000]">{formatUsdc(locked)} USDC locked</p>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {item.row?.statuses.map((status, milestoneIndex) => (
            <span key={milestoneIndex} className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-zinc-300">
              {milestoneIndex + 1}. {MILESTONE_STATUS[Number(status)] ?? "Unknown"}
            </span>
          ))}
        </div>
        {next || waiting ? <p className="mt-1.5 text-xs text-[#c6f000]">{next || waiting}</p> : null}
        {item.row ? <PactCardTimer pactId={item.id.toString()} escrow={item.escrow} statuses={item.row.statuses} /> : null}
      </MaterialCard>
    </Link>
  );
}
