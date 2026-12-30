"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getAddress, isAddress } from "viem";
import { useAccount } from "wagmi";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { PactCardFace } from "@/components/pact-card";
import { Button, Field } from "@/components/ui";
import type { PactGuardCard } from "@/lib/card";
import { downloadCardJpg } from "@/lib/card-image";
import { errorText } from "@/lib/errors";
import { linkQr } from "@/lib/receipt-qr";

export default function CardPage() {
  const { address } = useAccount();
  const [wallet, setWallet] = useState("");
  const [card, setCard] = useState<PactGuardCard | null>(null);
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(true);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("wallet") ?? "";
    if (query) {
      setWallet(query);
      void load(query);
      return;
    }
    if (address) {
      setWallet(address);
      void load(address);
    }
  }, [address]);

  useEffect(() => {
    if (!card) {
      setQr("");
      return;
    }
    setQr(linkQr(`${window.location.origin}/card?wallet=${card.wallet}`));
  }, [card]);

  async function load(value: string) {
    if (!isAddress(value)) {
      setNotice("Enter a wallet address.");
      setCard(null);
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/card?wallet=${getAddress(value)}`);
      const data = (await response.json()) as { card?: PactGuardCard | null; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not read this card");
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
    const url = `${window.location.origin}/card?wallet=${card.wallet}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied. Anyone with it can open this card.");
    } catch {
      setNotice(url);
    }
  }

  async function downloadCard() {
    if (!card) return;
    setSaving(true);
    setNotice("");
    try {
      await downloadCardJpg(card, qr);
      setNotice("Card downloaded. The JPG shows the front and the back.");
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Card</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        A public PactGuard card for any wallet. The front shows the cardholder and wallet. The back has the QR link. Email stays off the card.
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
                {busy ? "Reading Base Sepolia…" : "Open card"}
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
        <CardOpen label="Open card" onOpen={() => setFormOpen(true)} />
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {card ? (
        <div className="mt-4 grid gap-3">
          <PactCardFace card={card} qr={qr} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button disabled={saving || !qr} onClick={() => void downloadCard()}>
              {saving ? "Saving card…" : "Download card"}
            </Button>
            <Button variant="ghost" onClick={() => void copyLink()}>
              Copy card link
            </Button>
            <Link
              href={`/reputation?wallet=${card.wallet}`}
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              Open reputation
            </Link>
          </div>
        </div>
      ) : null}
    </main>
  );
}
