"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { MaterialCard } from "@/components/material-card";
import { PactCardFace } from "@/components/pact-card";
import { Button } from "@/components/ui";
import { WalletButton } from "@/components/wallet-button";
import type { PactGuardCard } from "@/lib/card";
import { renderCardJpg, saveCardJpg, type CardJpg } from "@/lib/card-image";
import { errorText } from "@/lib/errors";
import { payToPath } from "@/lib/pay-request";
import { linkQr } from "@/lib/receipt-qr";

export default function CardPage() {
  const { address } = useAccount();
  const [card, setCard] = useState<PactGuardCard | null>(null);
  const [qr, setQr] = useState("");
  const [jpg, setJpg] = useState<CardJpg | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!address) {
      setCard(null);
      setNotice("");
      setBusy(false);
      if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
      return;
    }
    void load(address);
  }, [address]);

  useEffect(() => {
    if (!card) {
      setQr("");
      return;
    }
    setQr(linkQr(`${window.location.origin}${payToPath(card.wallet)}`));
  }, [card]);

  useEffect(() => {
    if (!address || !card || !qr) {
      setJpg((current) => {
        if (current) URL.revokeObjectURL(current.url);
        return null;
      });
      setPreview(false);
      return;
    }
    let cancelled = false;
    void renderCardJpg(card, qr)
      .then((image) => {
        if (cancelled) {
          URL.revokeObjectURL(image.url);
          return;
        }
        setJpg((current) => {
          if (current) URL.revokeObjectURL(current.url);
          return image;
        });
      })
      .catch((error) => {
        if (!cancelled) setNotice(errorText(error));
      });
    return () => {
      cancelled = true;
    };
  }, [address, card, qr]);

  async function load(value: string) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/card?wallet=${encodeURIComponent(value)}`);
      const data = (await response.json()) as { card?: PactGuardCard | null; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not read this card");
      if (!data.card) throw new Error("Could not read this card");
      setCard(data.card);
    } catch (error) {
      setCard(null);
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    if (!address || !card) return;
    const url = `${window.location.origin}${payToPath(card.wallet)}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Pay link copied. The payer opens Pay with this wallet filled.");
    } catch {
      setNotice(url);
    }
  }

  async function downloadCard() {
    if (!address || !jpg) return;
    setSaving(true);
    setNotice("");
    try {
      const mobile = window.matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|CoinbaseWallet|CBWallet/i.test(navigator.userAgent);
      const result = await saveCardJpg(jpg);
      if (result === "cancelled") {
        if (mobile) {
          setPreview(true);
          setNotice("Press and hold the image to save it.");
        }
        return;
      }
      if (result === "shared") {
        setNotice("Card ready. Save it from the share sheet.");
        return;
      }
      if (mobile) {
        setPreview(true);
        setNotice("Press and hold the image to save it.");
        return;
      }
      setNotice("Card downloaded. The JPG shows the front and the back.");
    } catch (error) {
      setPreview(true);
      setNotice(jpg ? "Press and hold the image to save it." : errorText(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Card</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        Your PactGuard card for the connected wallet. The front shows the cardholder and wallet. The back QR opens Pay for this wallet. Email stays off the card.
      </p>

      {!address ? (
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold text-white">Connect a wallet</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Connect to open, download, or share your card.</p>
          <div className="mt-6">
            <WalletButton className="w-full" label="Connect wallet" />
          </div>
        </MaterialCard>
      ) : null}

      {address && busy ? <p className="mt-4 text-sm leading-6 text-zinc-300">Reading Base Sepolia…</p> : null}
      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {address && card ? (
        <div className="mt-4 grid gap-3">
          <PactCardFace card={card} qr={qr} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button disabled={saving || !jpg} onClick={() => void downloadCard()}>
              {saving ? "Saving card…" : "Download card"}
            </Button>
            <Button variant="ghost" onClick={() => void copyLink()}>
              Copy pay link
            </Button>
            <Link
              href={`/reputation?wallet=${card.wallet}`}
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              Open reputation
            </Link>
          </div>
          {preview && jpg ? (
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
              <img src={jpg.url} alt="PactGuard card" className="w-full rounded-xl" />
              <p className="mt-3 text-center text-xs text-zinc-400">Press and hold the image to save it.</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}
