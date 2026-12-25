"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { baseSepolia } from "viem/chains";
import { useAccount, usePublicClient, useReadContract, useSignMessage, useSwitchChain, useWriteContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { MaterialCard } from "@/components/material-card";
import { SourceList } from "@/components/source-list";
import { WalletLabel } from "@/components/wallet-label";
import { Button, TextArea } from "@/components/ui";
import { MILESTONE_STATUS, pactEscrowAbi } from "@/lib/abi";
import { postJson } from "@/lib/client-api";
import { escrowAddress, isKnownEscrow, previousEscrowAddress, ZERO_ADDRESS } from "@/lib/config";
import { getAddress } from "viem";
import { errorText } from "@/lib/errors";
import { sameAddress } from "@/lib/format";
import { asChainPact } from "@/lib/pact-view";
import { signedBody } from "@/lib/sign";
import { evidenceHashOf } from "@/lib/terms";
import { formatUsdc } from "@/lib/usdc";
import { duty, partyOpen } from "@/lib/duty";
import { timeoutDeadline } from "@/lib/timeout";
import { PactTimer, useNowSeconds, usePactClock } from "@/components/pact-timer";

type Review = {
  available: boolean;
  summary?: string;
  question?: string;
  verdict?: "pass" | "gaps" | "fail" | null;
  checklist?: { item: string; met: boolean; note: string }[];
  sources?: { title: string; url: string }[];
};

type StoredMilestone = {
  index: number;
  title: string;
  description: string;
  criteria: string;
  amount: string;
  evidenceText: string | null;
  evidenceHash: string | null;
  aiReview: string | null;
};

type StoredPact = {
  id: number;
  title: string;
  summary: string;
  client: string;
  freelancer: string;
  clientName: string;
  clientEmail: string;
  freelancerName: string;
  freelancerEmail: string;
  milestones: StoredMilestone[];
};

const verdictTone: Record<string, string> = {
  pass: "text-[#c6f000]",
  gaps: "text-amber-200",
  fail: "text-red-300",
};

export default function PactPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const id = params.id;
  const numeric = /^\d+$/.test(id);
  const { address, chainId } = useAccount();
  const requested = search.get("escrow");
  const preferred = requested && isKnownEscrow(requested) ? getAddress(requested) : escrowAddress();
  const previous = previousEscrowAddress();
  const publicClient = usePublicClient();
  const queryClient = useQueryClient();
  const { writeContractAsync } = useWriteContract();
  const { signMessageAsync } = useSignMessage();
  const { switchChainAsync } = useSwitchChain();
  const [record, setRecord] = useState<StoredPact | null>(null);
  const [evidence, setEvidence] = useState<Record<number, string>>({});
  const [notice, setNotice] = useState("");
  const [receiptHash, setReceiptHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState<{ action: "submit" | "refund" | "dispute" | "reclaim"; index: number } | null>(null);
  const [declined, setDeclined] = useState<Record<number, boolean>>({});
  const [packOpen, setPackOpen] = useState(true);
  const nowSeconds = useNowSeconds();
  const preferredQuery = useReadContract({
    address: preferred ?? ZERO_ADDRESS,
    abi: pactEscrowAbi,
    functionName: "getPact",
    args: numeric ? [BigInt(id)] : undefined,
    query: { enabled: Boolean(preferred && numeric) },
  });
  const fallbackQuery = useReadContract({
    address: previous ?? ZERO_ADDRESS,
    abi: pactEscrowAbi,
    functionName: "getPact",
    args: numeric ? [BigInt(id)] : undefined,
    query: { enabled: Boolean(!requested && previous && numeric && preferredQuery.isError) },
  });
  const escrow = fallbackQuery.data ? previous : preferred;
  const pactQuery = fallbackQuery.data ? fallbackQuery : preferredQuery;
  const chainPending = pactQuery.isLoading || (!requested && preferredQuery.isError && fallbackQuery.isLoading);
  const { clock, loading: clockLoading } = usePactClock(numeric && pactQuery.data ? id : null, refreshKey, escrow);

  useEffect(() => {
    if (!numeric || !escrow) return;
    let cancelled = false;
    fetch(`/api/pacts/${id}?escrow=${escrow}`)
      .then(async (response) => {
        if (response.status === 404) return null;
        if (!response.ok) throw new Error("Could not load the agreement text");
        return response.json() as Promise<{ pact: StoredPact }>;
      })
      .then((data) => {
        if (!cancelled) setRecord(data?.pact ?? null);
      })
      .catch((error: unknown) => {
        if (!cancelled) setNotice(errorText(error));
      });
    return () => {
      cancelled = true;
    };
  }, [id, numeric, refreshKey, escrow]);

  async function ensureChain() {
    if (chainId !== baseSepolia.id) {
      await switchChainAsync({ chainId: baseSepolia.id });
    }
  }

  async function afterChain() {
    await queryClient.invalidateQueries();
    setRefreshKey((value) => value + 1);
  }

  async function saveEvidence(index: number) {
    if (!address) throw new Error("Connect the freelancer wallet");
    const text = evidence[index]?.trim();
    if (!text) throw new Error("Describe the work that was delivered");
    const payload = { pactId: Number(id), escrow, index, evidenceText: text };
    const signed = await signedBody(signMessageAsync, "save-evidence", address, payload);
    await postJson(`/api/pacts/${id}/evidence`, { index, escrow, evidenceText: text, ...signed });
    return evidenceHashOf(text);
  }

  async function submit(index: number) {
    if (!escrow || !publicClient) return;
    setBusy(true);
    setNotice("");
    try {
      const hash = await saveEvidence(index);
      await ensureChain();
      setNotice("Submit the evidence hash on Base Sepolia.");
      const tx = await writeContractAsync({
        address: escrow,
        abi: pactEscrowAbi,
        functionName: "submit",
        args: [BigInt(id), BigInt(index), hash],
      });
      await publicClient.waitForTransactionReceipt({ hash: tx });
      await afterChain();
      setPending(null);
      setReceiptHash(tx);
      setNotice("Evidence is on-chain. The client can review it and release this milestone.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function act(action: "release" | "refund" | "dispute" | "reclaim", index: number) {
    if (!escrow || !publicClient || !address) return;
    setBusy(true);
    setNotice("");
    try {
      await ensureChain();
      const tx = await writeContractAsync({
        address: escrow,
        abi: pactEscrowAbi,
        functionName: action,
        args: [BigInt(id), BigInt(index)],
      });
      await publicClient.waitForTransactionReceipt({ hash: tx });
      setReceiptHash(tx);
      let mailed = false;
      if (action === "release" || action === "refund" || action === "reclaim") {
        try {
          const result = await postJson<{ mailed?: boolean }>(`/api/pacts/${id}/notice`, {
            kind: action === "release" ? "released" : action === "reclaim" ? "reclaimed" : "refunded",
            index,
            escrow,
            txHash: tx,
          });
          mailed = Boolean(result.mailed);
        } catch {
          // The payment already moved. A missing email does not undo it.
        }
      }
      await afterChain();
      setPending(null);
      setNotice(
        action === "release"
          ? mailed
            ? "Payment released. You and the freelancer were emailed."
            : "Payment released. Reputation counters were updated."
          : action === "refund"
            ? mailed
              ? "Milestone refunded. You and the freelancer were emailed."
              : "Milestone refunded."
            : action === "reclaim"
              ? mailed
                ? "The waiting time ended. The USDC returned to the client."
                : "The waiting time ended. The USDC returned to the client."
              : "Milestone disputed. If nobody acts for 2 hours, the USDC returns to the client.",
      );
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  function openPending(action: "submit" | "refund" | "dispute" | "reclaim", index: number) {
    if (action === "submit" && !evidence[index]?.trim()) {
      setPending(null);
      setNotice("Describe the work that was delivered.");
      return;
    }
    setNotice("");
    setPending({ action, index });
  }

  async function declineDelivery(index: number) {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      const payload = { pactId: Number(id), escrow, index };
      const signed = await signedBody(signMessageAsync, "decline-delivery", address, payload);
      const result = await postJson<{ mailed?: boolean }>(`/api/pacts/${id}/notice`, { kind: "declined", index, escrow, ...signed });
      setDeclined((current) => ({ ...current, [index]: true }));
      setNotice(result.mailed ? "Funds stay locked. The freelancer was emailed." : "Funds stay locked. No email was sent.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function review(index: number) {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      const payload = { pactId: Number(id), escrow, index };
      const signed = await signedBody(signMessageAsync, "review", address, payload);
      const result = await postJson<Review>("/api/ai/review", { ...payload, ...signed });
      await afterChain();
      setNotice(result.summary || "Review updated.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  if (!numeric) {
    return <main className="mx-auto max-w-3xl px-5 py-16 text-sm text-zinc-300">This pact id is not valid.</main>;
  }

  const chain = pactQuery.data ? asChainPact(pactQuery.data) : undefined;
  const isClient = sameAddress(chain?.client, address);
  const isFreelancer = sameAddress(chain?.freelancer, address);
  const timeoutReady = Boolean(clock?.enforceable);
  const activeIndex = chain?.statuses.findIndex((status) => {
    const value = Number(status);
    return value === 5 || value === 1 || value === 2;
  }) ?? -1;

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5 md:pb-24">
      <Link href="/app" className="text-sm text-zinc-400 hover:text-white">
        Back to agreements
      </Link>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c6f000]">Pact #{id}</p>
        <button
          type="button"
          className="text-sm text-zinc-300 hover:text-white"
          onClick={() => {
            void navigator.clipboard.writeText(window.location.href).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            });
          }}
        >
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
      <h1 className="mt-2 break-words text-3xl font-semibold text-white sm:text-4xl">{record?.title || "Untitled pact"}</h1>
      <p className="mt-3 text-sm leading-6 text-zinc-400">{record?.summary || "Agreement text has not been saved for this pact."}</p>
      {chain && address ? (
        <p className="mt-3 text-sm font-semibold text-[#c6f000]">
          {isClient ? "You are the client. You release or refund." : isFreelancer ? "You are the freelancer. You submit evidence." : "You can read this pact. Only the parties can act."}
        </p>
      ) : null}
      {escrow && (pactQuery.isLoading || (!requested && preferredQuery.isError && fallbackQuery.isLoading)) ? <p className="mt-6 text-sm text-zinc-400">Reading Base Sepolia…</p> : null}

      {!escrow ? (
        <MaterialCard className="mt-6">
          <p className="text-sm text-zinc-300">Deploy the contract and set NEXT_PUBLIC_ESCROW_ADDRESS to read this pact from Base Sepolia.</p>
        </MaterialCard>
      ) : null}
      {escrow && preferredQuery.isError && (Boolean(requested) || !previous || fallbackQuery.isError) ? (
        <MaterialCard className="mt-6">
          <p className="text-sm text-zinc-300">No pact with this id is on the configured contract.</p>
        </MaterialCard>
      ) : null}

      {chain ? (
        <MaterialCard highlight className="mt-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Pact pack</p>
              <p className="mt-2 text-sm leading-6 text-white">
                {chain.statuses.filter((status) => Number(status) === 3).length} released · {chain.statuses.filter((status) => Number(status) === 4).length} refunded · {chain.statuses.filter((status) => Number(status) === 2).length} awaiting release
              </p>
            </div>
            <button
              type="button"
              className="text-xs font-semibold uppercase tracking-[0.14em] text-[#c6f000]"
              onClick={() => setPackOpen((open) => !open)}
            >
              {packOpen ? "Fold" : "Open"}
            </button>
          </div>
          {activeIndex >= 0 ? (
            <div className="mt-4">
              {clock ? (
                <PactTimer
                  status={Number(chain.statuses[activeIndex])}
                  waitingSince={clock.waitingSince[activeIndex] ?? 0}
                  disputeWindow={clock.disputeWindow}
                  responseWindow={clock.responseWindow}
                  nowSeconds={nowSeconds}
                  enforceable={clock.enforceable}
                />
              ) : clockLoading || chainPending ? (
                <p className="font-display text-3xl tracking-wide text-[#c6f000]">--:--:--</p>
              ) : (
                <p className="text-sm leading-6 text-zinc-400">The timer could not be read from Base Sepolia.</p>
              )}
            </div>
          ) : null}

          {packOpen ? (
            <div className="mt-5 grid gap-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Next</p>
                <p className="mt-2 text-sm leading-6 text-white">
                  {(() => {
                    const item = chain.statuses
                      .map((status, index) => ({ index, text: duty(Number(status), isClient, isFreelancer, timeoutReady) }))
                      .find((entry) => entry.text);
                    if (!item?.text) return "Nothing is waiting. Released and refunded milestones stay on the record.";

                    return `Milestone ${item.index + 1}. ${item.text}`;
                  })()}
                </p>
              </div>

              <div className="grid gap-4 border-t border-white/10 pt-5 text-sm sm:grid-cols-3">
                <p>
                  <span className="text-zinc-500">Client</span>
                  <br />
                  <WalletLabel address={chain.client} savedName={record?.clientName} />
                  {partyOpen(chain.statuses, "client") ? <span className="ml-2 rounded-full bg-[#c6f000]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c6f000]">Open</span> : null}
                  {record?.clientEmail ? <><br />{record.clientEmail}</> : null}
                </p>
                <p>
                  <span className="text-zinc-500">Freelancer</span>
                  <br />
                  <WalletLabel address={chain.freelancer} savedName={record?.freelancerName} />
                  {partyOpen(chain.statuses, "freelancer") ? <span className="ml-2 rounded-full bg-[#c6f000]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c6f000]">Open</span> : null}
                  {record?.freelancerEmail ? <><br />{record.freelancerEmail}</> : null}
                </p>
                <p>
                  <span className="text-zinc-500">Progress</span>
                  <br />
                  {chain.statuses.filter((status) => Number(status) === 3).length} released · {chain.statuses.filter((status) => Number(status) === 4).length} refunded · {chain.statuses.filter((status) => Number(status) === 2).length} awaiting release
                </p>
              </div>

              {chain.amounts.map((amount, index) => {
                const status = Number(chain.statuses[index]);
                const stored = record?.milestones.find((milestone) => milestone.index === index);
                const reviewData = parseReview(stored?.aiReview);
                const highlight = status === 2;
                return (
                  <div key={index} className={`border-t border-white/10 pt-5 ${highlight ? "rounded-2xl border border-[#c6f000]/40 bg-black/20 p-4" : ""}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Milestone {index + 1}</p>
                        <p className="mt-1 text-xl font-semibold">{stored?.title || `Milestone ${index + 1}`}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-[#c6f000]">{formatUsdc(amount)} USDC</p>
                        <p className="mt-1 text-xs uppercase tracking-wide text-zinc-400">{MILESTONE_STATUS[status] ?? "Unknown"}</p>
                      </div>
                    </div>
                    {stored?.description ? <p className="mt-4 text-sm leading-6 text-zinc-300">{stored.description}</p> : null}
                    {stored?.criteria ? (
                      <p className="mt-3 text-sm leading-6 text-zinc-400">
                        <span className="text-zinc-200">Acceptance criteria. </span>
                        {stored.criteria}
                      </p>
                    ) : null}
                    {stored?.evidenceText ? (
                      <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-4">
                        <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">Evidence</p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-zinc-200">{stored.evidenceText}</p>
                      </div>
                    ) : null}
                    {reviewData ? (
                      <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-4">
                        <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">AI review</p>
                        <p className={`mt-2 text-sm font-semibold ${reviewData.verdict ? verdictTone[reviewData.verdict] : "text-zinc-300"}`}>
                          {reviewData.verdict ? reviewData.verdict : "Unavailable"}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-zinc-300">{reviewData.summary}</p>
                        <ul className="mt-3 grid gap-2">
                          {reviewData.checklist?.map((item) => (
                            <li key={item.item} className="text-sm text-zinc-400">
                              <span className={item.met ? "text-[#c6f000]" : "text-orange-200"}>{item.met ? "Met" : "Gap"}</span>
                              {" · "}
                              {item.item}
                              {item.note ? ` — ${item.note}` : ""}
                            </li>
                          ))}
                        </ul>
                        <SourceList sources={reviewData.sources} />
                        <p className="mt-3 text-xs text-zinc-500">The model cannot move funds. Your answer below is what releases them.</p>
                      </div>
                    ) : null}

                    {isFreelancer && status === 1 && pending?.index !== index ? (
                      <div className="mt-4 grid gap-3">
                        <TextArea
                          label="Evidence"
                          value={evidence[index] ?? ""}
                          placeholder="Links, files, and what was delivered."
                          onChange={(event) => setEvidence((current) => ({ ...current, [index]: event.target.value }))}
                        />
                        <Button disabled={busy} onClick={() => openPending("submit", index)}>
                          Review submission
                        </Button>
                      </div>
                    ) : null}

                    {stored?.evidenceText && isFreelancer && pending?.index !== index ? (
                      <Button className="mt-4" variant="ghost" disabled={busy} onClick={() => review(index)}>
                        Run AI review
                      </Button>
                    ) : null}

                    {isClient && status === 2 && pending?.index !== index ? (
                      <div className="mt-4 rounded-2xl border border-[#c6f000]/50 bg-black/40 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">PactGuard</p>
                        <p className="mt-2 text-lg font-semibold text-white">{reviewData?.question || "Was this delivered?"}</p>
                        <p className="mt-2 text-sm leading-6 text-zinc-400">
                          Agree and your wallet releases {formatUsdc(amount)} USDC to <WalletLabel address={chain.freelancer} savedName={record?.freelancerName} />. Decline and the funds stay locked.
                        </p>
                        {declined[index] ? <p className="mt-2 text-sm text-orange-200">You declined. The funds stay locked until you agree or dispute.</p> : null}
                        <div className="mt-4 grid gap-2">
                          <Button variant="ghost" disabled={busy || !address} onClick={() => review(index)}>
                            {busy ? "Asking…" : reviewData ? "Ask again" : "Ask PactGuard"}
                          </Button>
                          <Button
                            disabled={busy || !address}
                            onClick={() => {
                              setDeclined((current) => ({ ...current, [index]: false }));
                              void act("release", index);
                            }}
                          >
                            {busy ? "Waiting for wallet…" : `Yes, release ${formatUsdc(amount)} USDC`}
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={busy}
                            onClick={() => void declineDelivery(index)}
                          >
                            No, it was not delivered
                          </Button>
                        </div>
                      </div>
                    ) : null}
                    {isClient && status === 1 && pending?.index !== index ? (
                      <Button className="mt-4" variant="ghost" disabled={busy} onClick={() => openPending("refund", index)}>
                        Review refund
                      </Button>
                    ) : null}
                    {(isClient || isFreelancer) && (status === 1 || status === 2) && pending?.index !== index ? (
                      <Button className="mt-3" variant="danger" disabled={busy} onClick={() => openPending("dispute", index)}>
                        Review dispute
                      </Button>
                    ) : null}
                    {timeoutReady && clock ? (
                      <TimeoutNote
                        status={status}
                        waitingSince={BigInt(clock.waitingSince[index] ?? 0)}
                        disputeWindow={BigInt(clock.disputeWindow)}
                        responseWindow={BigInt(clock.responseWindow)}
                        nowSeconds={nowSeconds ?? 0}
                        amount={formatUsdc(amount)}
                        connected={Boolean(address)}
                        busy={busy}
                        hidden={pending?.index === index || nowSeconds === null}
                        onReclaim={() => openPending("reclaim", index)}
                      />
                    ) : null}
                    {pending?.index === index ? (
                      <ActionReview
                        action={pending.action}
                        amount={formatUsdc(amount)}
                        evidenceText={pending.action === "submit" ? evidence[index]?.trim() : stored?.evidenceText}
                        busy={busy}
                        onConfirm={() => {
                          if (pending.action === "submit") void submit(index);
                          else void act(pending.action, index);
                        }}
                        onBack={() => setPending(null)}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm leading-6 text-zinc-400">Open this pack to see the parties, progress, and every milestone.</p>
          )}
        </MaterialCard>
      ) : null}
      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-200">{notice}</p> : null}
      {receiptHash ? (
        <Link href={`/tx/${receiptHash}`} className="mt-3 inline-block text-sm text-[#c6f000] underline-offset-4 hover:underline">
          Confirm this transaction
        </Link>
      ) : null}
    </main>
  );
}

function ActionReview({
  action,
  amount,
  evidenceText,
  busy,
  onConfirm,
  onBack,
}: {
  action: "submit" | "refund" | "dispute" | "reclaim";
  amount: string;
  evidenceText?: string | null;
  busy: boolean;
  onConfirm: () => void;
  onBack: () => void;
}) {
  const copy = {
    submit: {
      label: "Ready to submit",
      body: "This evidence is hashed and written to Base Sepolia. v0.1 does not replace it after you confirm.",
      confirm: "Confirm and submit",
    },
    refund: {
      label: "Ready to refund",
      body: `This returns ${amount} USDC to the client wallet. A submitted milestone cannot be refunded.`,
      confirm: "Confirm and refund",
    },
    dispute: {
      label: "Ready to dispute",
      body: "This freezes the milestone. If nobody acts for 2 hours, anyone can return the USDC to the client.",
      confirm: "Confirm and dispute",
    },
    reclaim: {
      label: "Ready to return",
      body: `The waiting time has ended. This returns ${amount} USDC to the client wallet.`,
      confirm: "Confirm and return",
    },
  }[action];

  return (
    <div className={`mt-4 rounded-2xl border bg-black/40 p-4 ${action === "dispute" ? "border-orange-300/40" : "border-[#c6f000]/50"}`}>
      <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${action === "dispute" ? "text-orange-200" : "text-[#c6f000]"}`}>{copy.label}</p>
      <p className="mt-2 text-sm leading-6 text-zinc-300">{copy.body}</p>
      {action === "submit" && evidenceText ? (
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-200">{evidenceText}</p>
      ) : null}
      <div className="mt-4 grid gap-2">
        <Button variant={action === "dispute" ? "danger" : "primary"} disabled={busy} onClick={onConfirm}>
          {busy ? "Waiting for wallet…" : copy.confirm}
        </Button>
        <button type="button" className="text-sm text-zinc-400 hover:text-white" onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}

function TimeoutNote({
  status,
  waitingSince,
  disputeWindow,
  responseWindow,
  nowSeconds,
  amount,
  connected,
  busy,
  hidden,
  onReclaim,
}: {
  status: number;
  waitingSince: bigint;
  disputeWindow: bigint;
  responseWindow: bigint;
  nowSeconds: number;
  amount: string;
  connected: boolean;
  busy: boolean;
  hidden: boolean;
  onReclaim: () => void;
}) {
  const deadline = timeoutDeadline(status, waitingSince, disputeWindow, responseWindow);
  if (!deadline || hidden) return null;
  const ended = nowSeconds >= deadline;
  if (!ended) return null;
  return (
    <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Waiting time</p>
      <p className="mt-2 text-sm leading-6 text-zinc-300">The waiting time has ended. The USDC can return to the client.</p>
      {connected ? (
        <Button className="mt-3" variant="ghost" disabled={busy} onClick={onReclaim}>
          Return {amount} USDC to the client
        </Button>
      ) : (
        <p className="mt-2 text-sm leading-6 text-zinc-400">Connect a wallet to return this USDC to the client.</p>
      )}
    </div>
  );
}

function parseReview(value?: string | null): Review | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as Review;
  } catch {
    return null;
  }
}
