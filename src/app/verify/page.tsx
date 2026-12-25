"use client";

import { useEffect, useState } from "react";
import { useAccount, useSignMessage } from "wagmi";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { SourceList } from "@/components/source-list";
import { Button, Field, TextArea } from "@/components/ui";
import { postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";
import { signedBody } from "@/lib/sign";

type Review = {
  available: boolean;
  verdict: "pass" | "gaps" | "fail" | null;
  question: string;
  summary: string;
  checklist: { item: string; met: boolean; note: string }[];
  sources?: { title: string; url: string }[];
};

type Verification = {
  id: number;
  title: string;
  criteria: string;
  evidence: string;
  review: Review;
  createdAt: string;
};

export default function VerifyPage() {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [title, setTitle] = useState("");
  const [criteria, setCriteria] = useState("");
  const [evidence, setEvidence] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(true);
  const [current, setCurrent] = useState<Review | null>(null);
  const [history, setHistory] = useState<Verification[]>([]);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    fetch(`/api/verify?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : { verifications: [] }))
      .then((data: { verifications?: Verification[] }) => {
        if (!cancelled) setHistory(data.verifications ?? []);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [address, current]);

  async function verify() {
    if (!address) return;
    setBusy(true);
    setNotice("");
    try {
      const payload = { title: title.trim(), criteria: criteria.trim(), evidence: evidence.trim() };
      if (payload.criteria.length < 8) throw new Error("Describe what done looks like.");
      if (payload.evidence.length < 8) throw new Error("Paste what was delivered.");
      const signed = await signedBody(signMessageAsync, "verify", address, payload);
      const result = await postJson<{ verification: Verification }>("/api/verify", { ...payload, ...signed });
      setCurrent(result.verification.review);
      setNotice("This check does not release funds. Only a client release on a pact can do that.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Verify</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        PactGuard reads a deliverable against the criteria. Linked pages are read when Exa is configured. The review is advisory. It never moves USDC.
      </p>

      {!isConnected || !address ? (
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold text-white">Connect a wallet</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Your wallet signs the request. It does not pay anything.</p>
          <div className="mt-6">
            <WalletButton className="w-full" label="Connect wallet" />
          </div>
        </MaterialCard>
      ) : (
        formOpen ? (
        <MaterialCard highlight className="mt-8">
          <div className="mb-4 flex justify-end">
            <CardClose onClose={() => setFormOpen(false)} />
          </div>
          <div className="grid gap-4">
            <Field label="Title" value={title} placeholder="Homepage delivery" onChange={(event) => setTitle(event.target.value)} />
            <TextArea
              label="Acceptance criteria"
              value={criteria}
              placeholder="Both pages are approved in writing."
              onChange={(event) => setCriteria(event.target.value)}
            />
            <TextArea
              label="Evidence"
              value={evidence}
              placeholder="Links, files, and what was delivered."
              onChange={(event) => setEvidence(event.target.value)}
            />
            <Button disabled={busy} onClick={verify}>
              {busy ? "Waiting for wallet…" : "Check this deliverable"}
            </Button>
          </div>
        </MaterialCard>
        ) : (
          <CardOpen label="Open verify" onOpen={() => setFormOpen(true)} />
        )
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {current ? (
        <MaterialCard className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">
            {current.available ? current.verdict : "Review unavailable"}
          </p>
          <p className="mt-2 text-lg font-semibold text-white">{current.question}</p>
          <p className="mt-2 text-sm leading-6 text-zinc-300">{current.summary}</p>
          {current.checklist.length > 0 ? (
            <ul className="mt-4 grid gap-2">
              {current.checklist.map((item) => (
                <li key={item.item} className="text-sm">
                  <span className={item.met ? "text-[#c6f000]" : "text-orange-200"}>{item.met ? "Met" : "Gap"}</span>
                  <span className="text-white"> · {item.item}</span>
                  {item.note ? <span className="block text-zinc-400">{item.note}</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          <SourceList sources={current.sources} />
        </MaterialCard>
      ) : null}

      <div className="mt-8 grid gap-3">
        {history.map((item) => (
          <button key={item.id} type="button" className="text-left" onClick={() => setCurrent(item.review)}>
            <MaterialCard>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
                {item.review.available ? item.review.verdict : "Unread"}
              </p>
              <p className="mt-2 font-semibold text-white">{item.title || "Untitled deliverable"}</p>
              <p className="mt-1 line-clamp-2 text-sm text-zinc-400">{item.review.summary}</p>
            </MaterialCard>
          </button>
        ))}
      </div>
    </main>
  );
}
