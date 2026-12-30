"use client";

import Link from "next/link";
import { useState } from "react";
import { isAddress } from "viem";
import { useAccount } from "wagmi";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { Button, Field } from "@/components/ui";
import { apiCatalog } from "@/lib/api-catalog";
import { errorText } from "@/lib/errors";

const reads = [
  { id: "reputation", label: "Reputation", path: (wallet: string) => `/api/reputation?wallet=${wallet}` },
  { id: "card", label: "Card", path: (wallet: string) => `/api/card?wallet=${wallet}` },
  { id: "pacts", label: "Pacts", path: (wallet: string) => `/api/pacts?wallet=${wallet}` },
  { id: "pay", label: "Pay", path: (wallet: string) => `/api/pay?wallet=${wallet}` },
  { id: "verify", label: "Verify", path: (wallet: string) => `/api/verify?wallet=${wallet}` },
  { id: "risk", label: "Risk", path: (wallet: string) => `/api/risk?wallet=${wallet}` },
  { id: "profile", label: "Profile", path: (wallet: string) => `/api/profile?wallet=${wallet}` },
] as const;

export default function ApiPage() {
  const { address } = useAccount();
  const [wallet, setWallet] = useState("");
  const [readId, setReadId] = useState<(typeof reads)[number]["id"]>("reputation");
  const [body, setBody] = useState("");
  const [called, setCalled] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(true);
  const read = reads.find((item) => item.id === readId) ?? reads[0];
  const preview = `GET ${read.path(isAddress(wallet) ? wallet : "0x…")}`;

  async function run(value: string) {
    if (!isAddress(value)) {
      setNotice("Enter a wallet address.");
      setBody("");
      setCalled("");
      return;
    }
    const path = read.path(value);
    setCalled(`GET ${path}`);
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(path);
      const json = await response.json();
      setBody(JSON.stringify(json, null, 2));
      if (!response.ok) setNotice("The API returned an error. The body is below.");
    } catch (error) {
      setBody("");
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">API</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        Call PactGuard from your own product. Reads are open. Writes need the wallet that is allowed to act. The API cannot release USDC on its own.
      </p>
      <Link href="/api/docs" className="mt-4 inline-flex rounded-full border border-[#c6f000]/50 px-4 py-2 text-sm font-semibold text-[#c6f000]">
        Developer docs
      </Link>

      {formOpen ? (
        <MaterialCard highlight className="mt-8">
          <div className="mb-4 flex items-start justify-between gap-3">
            <p className="text-sm text-zinc-400">Try a public read. The response is the same JSON another app receives.</p>
            <CardClose onClose={() => setFormOpen(false)} />
          </div>
          <div className="grid gap-4">
            <div className="flex flex-wrap gap-2">
              {reads.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`rounded-full border px-4 py-2 text-sm font-semibold ${readId === item.id ? "border-[#c6f000] bg-[#c6f000] text-black" : "border-white/15 text-white"}`}
                  onClick={() => setReadId(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <Field label="Wallet" value={wallet} placeholder="0x…" onChange={(event) => setWallet(event.target.value.trim())} />
            <p className="break-all font-mono text-xs text-zinc-400">{preview}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button disabled={busy} onClick={() => void run(wallet)}>
                {busy ? "Reading…" : "Call the API"}
              </Button>
              {address ? (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setWallet(address);
                    void run(address);
                  }}
                >
                  Use connected wallet
                </Button>
              ) : null}
            </div>
          </div>
        </MaterialCard>
      ) : (
        <CardOpen label="Open API" onOpen={() => setFormOpen(true)} />
      )}

      {called ? <p className="mt-4 break-all font-mono text-xs text-zinc-400">{called}</p> : null}
      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}
      {body ? (
        <pre className="mt-4 max-h-96 overflow-auto rounded-2xl border border-white/10 bg-[#141816] p-4 text-xs leading-5 text-zinc-200">{body}</pre>
      ) : null}

      <div className="mt-8 grid gap-3">
        {apiCatalog.routes.map((route) => (
          <MaterialCard key={`${route.method} ${route.path}`}>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">
              {route.method} · {route.auth === "none" ? "Public read" : route.auth === "transaction" ? "Proven by the transaction" : `Signed action: ${route.auth}`}
            </p>
            <p className="mt-2 break-all font-semibold text-white">{route.path}</p>
            <p className="mt-2 text-sm leading-6 text-zinc-400">{route.detail}</p>
            {"body" in route ? <p className="mt-2 text-sm leading-6 text-zinc-300">{route.body}</p> : null}
            <p className="mt-2 text-sm leading-6 text-zinc-500">{route.returns}</p>
          </MaterialCard>
        ))}
      </div>

      <MaterialCard className="mt-4">
        <p className="text-sm font-semibold text-white">How a write is signed</p>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          The wallet signs this text. The nonce is the current time in milliseconds and expires after 10 minutes. The same signature cannot be sent twice.
        </p>
        <pre className="mt-4 overflow-auto rounded-xl border border-white/10 bg-black/30 p-4 text-xs leading-5 text-zinc-200">
          {apiCatalog.signature.lines.join("\n")}
        </pre>
        <p className="mt-4 text-sm leading-6 text-zinc-400">
          The machine-readable index is <span className="text-white">GET /api/catalog</span>. The walkthrough for a developer is on the docs page.
        </p>
      </MaterialCard>
    </main>
  );
}
