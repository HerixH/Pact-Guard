"use client";

import { useState } from "react";
import { useAccount, useSignMessage } from "wagmi";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { Button, Field } from "@/components/ui";
import { WalletLabel } from "@/components/wallet-label";
import { postJson } from "@/lib/client-api";
import { errorText } from "@/lib/errors";
import { signedBody } from "@/lib/sign";
import type { RiskReport } from "@/lib/risk";

type Check = {
  id: number;
  subject: string;
  report: RiskReport;
  createdAt: string;
};

const tone: Record<RiskReport["level"], string> = {
  low: "text-[#c6f000]",
  watch: "text-zinc-200",
  high: "text-orange-200",
};

export default function RiskPage() {
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [subject, setSubject] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"sign" | "read" | "idle">("idle");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(true);
  const [current, setCurrent] = useState<RiskReport | null>(null);

  async function check() {
    if (!address) return;
    setBusy(true);
    setStep("sign");
    setNotice("");
    try {
      const payload = { subject: subject.trim() };
      if (payload.subject.length < 3) throw new Error("Enter a wallet address or a transaction hash.");
      const signed = await signedBody(signMessageAsync, "risk", address, payload);
      setStep("read");
      const result = await postJson<{ check: Check }>("/api/risk", { ...payload, ...signed });
      setCurrent(result.check.report);
      setNotice("This reading does not move USDC and does not block a wallet.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
      setStep("idle");
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Risk</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        PactGuard reads a wallet or a transaction on Base Sepolia, including wallet age and activity outside a pact. When Exa is configured, it also reads public pages that name the wallet. Each hash opens on Basescan. The result is advisory. It never moves USDC and it cannot freeze an address.
      </p>

      {!address ? (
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
            <Field
              label="Wallet or transaction"
              value={subject}
              placeholder="Any Base Sepolia wallet or transaction"
              onChange={(event) => setSubject(event.target.value.trim())}
            />
            <Button disabled={busy} onClick={check}>
              {step === "sign" ? "Approve in your wallet" : step === "read" ? "Reading…" : "Read the risk"}
            </Button>
          </div>
        </MaterialCard>
        ) : (
          <CardOpen label="Open risk" onOpen={() => setFormOpen(true)} />
        )
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {current ? <Report report={current} /> : null}
    </main>
  );
}

function Report({ report }: { report: RiskReport }) {
  const traces = report.traces?.length ? report.traces : fallbackTraces(report);
  const score = riskScore(report);
  const subject = report.kind === "wallet" ? <WalletLabel address={report.subject} /> : `${report.subject.slice(0, 10)}…${report.subject.slice(-6)}`;
  return (
    <MaterialCard className="mt-4">
      <div className="flex items-center gap-5">
        <ScoreRing percent={score} level={report.level} />
        <div className="min-w-0">
          <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${tone[report.level]}`}>{report.level}</p>
          <p className="mt-2 break-all text-sm font-semibold text-white">{subject}</p>
          {report.age ? (
            <p className="mt-2 text-sm leading-6 text-zinc-300">
              {report.kind === "transaction" ? "Sender wallet age" : "Wallet age"} {report.age.label}. {report.age.detail}
            </p>
          ) : null}
          <p className="mt-2 text-sm leading-6 text-zinc-300">{report.summary}</p>
        </div>
      </div>
      <div className="mt-5 grid gap-3">
        {report.findings.map((finding) => (
          <div key={`${finding.title}-${finding.detail}`} className="rounded-xl border border-white/10 px-4 py-3">
            <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${tone[finding.level]}`}>{finding.title}</p>
            <p className="mt-1 text-sm leading-6 text-zinc-300">{finding.detail}</p>
          </div>
        ))}
      </div>
      {traces.length > 0 ? <BasescanList key={report.subject} traces={traces} /> : null}
    </MaterialCard>
  );
}

function BasescanList({ traces }: { traces: NonNullable<RiskReport["traces"]> }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = traces.filter((trace) => {
    if (!needle) return true;
    return trace.hash.toLowerCase().includes(needle) || trace.label.toLowerCase().includes(needle);
  });

  function search() {
    setQuery(draft);
    setOpen(true);
  }

  return (
    <div className="mt-4 grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">
          Basescan · {traces.length}
        </p>
        <button
          type="button"
          className="text-xs font-semibold uppercase tracking-[0.14em] text-[#c6f000]"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Fold hashes" : "Open hashes"}
        </button>
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <div className="min-w-0 flex-1">
          <Field
            label="Search hashes"
            value={draft}
            placeholder="Hash or label"
            onChange={(event) => setDraft(event.target.value)}
          />
        </div>
        <Button type="submit">Search</Button>
      </form>
      {open ? (
        <>
          {visible.length === 0 ? <p className="text-sm text-zinc-400">No hashes match this search.</p> : null}
          {visible.map((trace) => (
            <a
              key={`${trace.label}-${trace.hash}`}
              href={trace.url}
              target="_blank"
              rel="noreferrer"
              className="break-all rounded-xl border border-white/10 px-4 py-3 text-sm leading-6 text-[#c6f000] underline"
            >
              {trace.label}
              <span className="mt-1 block font-mono text-xs text-zinc-300 no-underline">{foldHash(trace.hash)}</span>
            </a>
          ))}
        </>
      ) : null}
    </div>
  );
}

function foldHash(hash: string) {
  if (hash.length <= 14) return hash;
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

function riskScore(report: RiskReport): number {
  const weight = { low: 8, watch: 22, high: 40 };
  const raw = report.findings.reduce((total, finding) => total + weight[finding.level], 0);
  const score = Math.max(8, Math.min(96, raw));
  if (report.level === "high") return Math.max(score, 78);
  if (report.level === "watch") return Math.min(92, Math.max(score, 46));
  return Math.min(score, 34);
}

function ScoreRing({ percent, level }: { percent: number; level: RiskReport["level"] }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;
  const stroke = level === "high" ? "#fdba74" : level === "watch" ? "#d4d4d8" : "#c6f000";
  return (
    <div className="relative h-28 w-28 shrink-0" aria-label={`Risk score ${percent}%`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={radius} fill="none" className="stroke-white/10" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl leading-none text-white">{percent}</span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">%</span>
      </div>
    </div>
  );
}

function fallbackTraces(report: RiskReport): NonNullable<RiskReport["traces"]> {
  if (report.kind === "transaction") {
    return [{ hash: report.subject, url: `https://sepolia.basescan.org/tx/${report.subject}`, label: "This transaction" }];
  }
  return [{ hash: report.subject, url: `https://sepolia.basescan.org/address/${report.subject}`, label: "Wallet on Basescan" }];
}
