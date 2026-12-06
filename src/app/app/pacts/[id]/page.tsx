"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { baseSepolia } from "viem/chains";
import { useAccount, usePublicClient, useReadContract, useSignMessage, useSwitchChain, useWriteContract } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { MaterialCard } from "@/components/material-card";
import { Button, TextArea } from "@/components/ui";
import { MILESTONE_STATUS, pactEscrowAbi } from "@/lib/abi";
import { postJson } from "@/lib/client-api";
import { escrowAddress, ZERO_ADDRESS } from "@/lib/config";
import { errorText } from "@/lib/errors";
import { sameAddress, shortAddress, partyLine } from "@/lib/format";
import { asChainPact } from "@/lib/pact-view";
import { signedBody } from "@/lib/sign";
import { evidenceHashOf } from "@/lib/terms";
import { formatUsdc } from "@/lib/usdc";
import { duty, partyOpen } from "@/lib/duty";

type Review = {
  available: boolean;
  summary?: string;
  question?: string;
  verdict?: "pass" | "gaps" | "fail" | null;
  checklist?: { item: string; met: boolean; note: string }[];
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
  const id = params.id;
  const numeric = /^\d+$/.test(id);
  const { address, chainId } = useAccount();
  const escrow = escrowAddress();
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
  const [pending, setPending] = useState<{ action: "submit" | "refund" | "dispute"; index: number } | null>(null);
  const [declined, setDeclined] = useState<Record<number, boolean>>({});

  const pactQuery = useReadContract({
    address: escrow ?? ZERO_ADDRESS,
    abi: pactEscrowAbi,
    functionName: "getPact",
    args: numeric ? [BigInt(id)] : undefined,
    query: { enabled: Boolean(escrow && numeric) },
  });

  useEffect(() => {
    if (!numeric) return;
    let cancelled = false;
    fetch(`/api/pacts/${id}`)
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
  }, [id, numeric, refreshKey]);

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
    const payload = { pactId: Number(id), index, evidenceText: text };
    const signed = await signedBody(signMessageAsync, "save-evidence", address, payload);
    await postJson(`/api/pacts/${id}/evidence`, { index, evidenceText: text, ...signed });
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

  async function act(action: "release" | "refund" | "dispute", index: number) {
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
      if (action === "release" || action === "refund") {
        try {
          const result = await postJson<{ mailed?: boolean }>(`/api/pacts/${id}/notice`, {
            kind: action === "release" ? "released" : "refunded",
            index,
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
            : "Milestone disputed and frozen.",
      );
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  function openPending(action: "submit" | "refund" | "dispute", index: number) {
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
      const payload = { pactId: Number(id), index };
      const signed = await signedBody(signMessageAsync, "decline-delivery", address, payload);
      const result = await postJson<{ mailed?: boolean }>(`/api/pacts/${id}/notice`, { kind: "declined", index, ...signed });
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
      const payload = { pactId: Number(id), index };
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
      {escrow && pactQuery.isLoading ? <p className="mt-6 text-sm text-zinc-400">Reading Base Sepolia…</p> : null}

      {!escrow ? (
        <MaterialCard className="mt-6">
          <p className="text-sm text-zinc-300">Deploy the contract and set NEXT_PUBLIC_ESCROW_ADDRESS to read this pact from Base Sepolia.</p>
        </MaterialCard>
      ) : null}
      {escrow && pactQuery.isError ? (
        <MaterialCard className="mt-6">
          <p className="text-sm text-zinc-300">No pact with this id is on the configured contract.</p>
        </MaterialCard>
      ) : null}

      {chain ? (
        <>
          <MaterialCard highlight className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Next</p>
            <p className="mt-2 text-sm leading-6 text-white">
              {(() => {
                const item = chain.statuses
                  .map((status, index) => ({ index, text: duty(Number(status), isClient, isFreelancer) }))
                  .find((entry) => entry.text);
                if (!item?.text) return "Nothing is waiting. Released and refunded milestones stay on the record.";
                return `Milestone ${item.index + 1}. ${item.text}`;
              })()}
            </p>
          </MaterialCard>
          <MaterialCard className="mt-4">
            <div className="grid gap-4 text-sm sm:grid-cols-3">
              <p>
                <span className="text-zinc-500">Client</span>
                <br />
                {partyLine(record?.clientName, chain.client)}
                {partyOpen(chain.statuses, "client") ? <span className="ml-2 rounded-full bg-[#c6f000]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c6f000]">Open</span> : null}
                {record?.clientEmail ? <><br />{record.clientEmail}</> : null}
              </p>
              <p>
                <span className="text-zinc-500">Freelancer</span>
                <br />
                {partyLine(record?.freelancerName, chain.freelancer)}
                {partyOpen(chain.statuses, "freelancer") ? <span className="ml-2 rounded-full bg-[#c6f000]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c6f000]">Open</span> : null}
                {record?.freelancerEmail ? <><br />{record.freelancerEmail}</> : null}
              </p>
              <p>
                <span className="text-zinc-500">Progress</span>
                <br />
                {chain.statuses.filter((status) => Number(status) === 3).length} released · {chain.statuses.filter((status) => Number(status) === 2).length} awaiting release
              </p>
            </div>
          </MaterialCard>
        </>
      ) : null}

      <div className="mt-4 grid gap-4">
        {chain?.amounts.map((amount, index) => {
          const status = Number(chain.statuses[index]);
          const stored = record?.milestones.find((milestone) => milestone.index === index);
          const reviewData = parseReview(stored?.aiReview);
          const highlight = status === 2;
          return (
            <MaterialCard key={index} highlight={highlight}>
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
                    Agree and your wallet releases {formatUsdc(amount)} USDC to {partyLine(record?.freelancerName, chain.freelancer)}. Decline and the funds stay locked.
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
            </MaterialCard>
          );
        })}
      </div>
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
  action: "submit" | "refund" | "dispute";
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
      body: "This freezes the milestone. v0.1 has no arbitrator, so release and refund stay disabled.",
      confirm: "Confirm and dispute",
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

function parseReview(value?: string | null): Review | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as Review;
  } catch {
    return null;
  }
}
