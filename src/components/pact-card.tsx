"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Mark } from "@/components/mark";
import type { PactGuardCard } from "@/lib/card";
import { shortAddress } from "@/lib/format";
import { formatUsdc } from "@/lib/usdc";

export function PactCardFace({ card, qr }: { card: PactGuardCard; qr: string }) {
  const [back, setBack] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [glare, setGlare] = useState({ x: 50, y: 40 });
  const drag = useRef({ active: false, startX: 0, moved: false });
  const holder = (card.basename || card.name || shortAddress(card.wallet)).toUpperCase();
  const groups = cardNumber(card.wallet);

  function pointOnCard(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    return { px, py };
  }

  function tiltCard(event: PointerEvent<HTMLButtonElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { px, py } = pointOnCard(event);
    const flip = back ? -1 : 1;
    setTilt({ x: (0.5 - py) * 16, y: (px - 0.5) * 22 * flip });
    setGlare({ x: px * 100, y: py * 100 });
    if (drag.current.active && Math.abs(event.clientX - drag.current.startX) > 10) drag.current.moved = true;
  }

  function restCard() {
    setTilt({ x: 0, y: 0 });
    setGlare({ x: 50, y: 40 });
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    drag.current = { active: true, startX: event.clientX, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    tiltCard(event);
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    const dx = event.clientX - drag.current.startX;
    if (drag.current.moved && Math.abs(dx) > 36) setBack((value) => !value);
    else if (!drag.current.moved) setBack((value) => !value);
    drag.current = { active: false, startX: 0, moved: false };
    restCard();
  }

  return (
    <div className="grid gap-3">
      <div className="pact-visa-scene mx-auto w-full max-w-[18.75rem] sm:max-w-[26.5rem]">
        <button
          type="button"
          className="pact-visa-card block w-full text-left"
          aria-label={back ? "Show card front" : "Show card back"}
          onPointerDown={startDrag}
          onPointerMove={tiltCard}
          onPointerUp={endDrag}
          onPointerCancel={() => {
            drag.current = { active: false, startX: 0, moved: false };
            restCard();
          }}
          onPointerLeave={() => {
            if (!drag.current.active) restCard();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setBack((value) => !value);
            }
          }}
        >
          <div
            className={`pact-visa-stage${back ? " is-back" : ""}`}
            style={{ transform: `rotateX(${tilt.x}deg) rotateY(${(back ? 180 : 0) + tilt.y}deg)` }}
          >
            <CardFront holder={holder} groups={groups} card={card} glare={glare} />
            <CardBack qr={qr} wallet={card.wallet} glare={glare} />
          </div>
        </button>
      </div>
      <p className="text-center text-xs text-zinc-400">Move to tilt. Tap or drag to turn it over.</p>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Released" value={`${formatUsdc(BigInt(card.releasedVolume))} USDC`} accent />
        <Stat label="Milestones" value={card.releasedCount} />
        <Stat label="As client" value={String(card.asClient)} />
        <Stat label="As freelancer" value={String(card.asFreelancer)} />
      </div>
      {!card.onChain ? (
        <p className="text-sm leading-6 text-zinc-400">On-chain release totals appear after the escrow contract can be read.</p>
      ) : null}
    </div>
  );
}

function CardFront({
  holder,
  groups,
  card,
  glare,
}: {
  holder: string;
  groups: string[];
  card: PactGuardCard;
  glare: { x: number; y: number };
}) {
  return (
    <div className="pact-visa-face pact-visa-front">
      <img src="/brand/mark-links.svg" alt="" className="pact-visa-watermark" />
      <span className="pact-visa-glare" style={{ background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.34), transparent 42%)` }} />
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <Mark className="h-6 w-6 sm:h-8 sm:w-8" />
          <div>
            <p className="pact-visa-brand">PactGuard</p>
            <p className="pact-visa-kicker">Card</p>
          </div>
        </div>
        <ContactlessIcon />
      </div>
      <div className="mt-3 flex items-center gap-3 sm:mt-4">
        <ChipIcon />
      </div>
      <p className="pact-visa-number mt-3 sm:mt-4">{groups.slice(0, 5).join("  ")}</p>
      <p className="pact-visa-number">{groups.slice(5).join("  ")}</p>
      <div className="mt-auto flex items-end justify-between gap-3 pt-3 sm:pt-4">
        <div className="min-w-0">
          <p className="pact-visa-kicker">Cardholder</p>
          <p className="pact-visa-holder truncate">{holder}</p>
          {card.basename && card.name && card.basename !== card.name ? (
            <p className="pact-visa-sub truncate">{card.name}</p>
          ) : null}
        </div>
        <p className="pact-visa-mark">PactGuard</p>
      </div>
    </div>
  );
}

function CardBack({ qr, wallet, glare }: { qr: string; wallet: string; glare: { x: number; y: number } }) {
  return (
    <div className="pact-visa-face pact-visa-back">
      <img src="/brand/mark-links.svg" alt="" className="pact-visa-watermark pact-visa-watermark-back" />
      <span className="pact-visa-glare" style={{ background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.22), transparent 42%)` }} />
      <div className="pact-visa-stripe" />
      <div className="mt-3 flex items-start gap-3 px-4">
        <div className="pact-visa-sign min-w-0 flex-1">
          <p className="pact-visa-kicker">Wallet</p>
          <p className="break-all font-mono text-[10px] leading-4">{wallet}</p>
        </div>
        {qr ? <img src={qr} alt="Pay this wallet QR code" width={128} height={128} className="h-[5.35rem] w-[5.35rem] shrink-0 rounded-md bg-white p-1.5 sm:h-32 sm:w-32" /> : null}
      </div>
      <p className="mt-auto px-4 pb-4 text-[10px] leading-4 text-[#d7dec8]">
        Scan to pay this wallet. PactGuard does not hold your funds.
      </p>
    </div>
  );
}

function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/30 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">{label}</p>
      <p className={`mt-1 text-lg font-semibold ${accent ? "text-[#c6f000]" : "text-white"}`}>{value}</p>
    </div>
  );
}

function cardNumber(wallet: string) {
  const hex = wallet.replace(/^0x/i, "").toUpperCase();
  return hex.match(/.{1,4}/g) ?? [];
}

function ChipIcon() {
  return (
    <svg viewBox="0 0 48 36" className="h-7 w-10 shrink-0 sm:h-9 sm:w-12" aria-hidden="true">
      <rect x="0.6" y="0.6" width="46.8" height="34.8" rx="5" fill="#d7c27a" stroke="#b89a45" />
      <path d="M16 0.6v34.8M32 0.6v34.8M0.6 12h46.8M0.6 24h46.8" stroke="#b89a45" strokeWidth="1.2" />
      <rect x="18.5" y="13.5" width="11" height="9" rx="1.5" fill="#efe3b0" />
    </svg>
  );
}

function ContactlessIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 text-[#e8f0c8] sm:h-7 sm:w-7" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M8 8.2c2.4 2.2 2.4 5.4 0 7.6" strokeLinecap="round" />
      <path d="M11.2 5.6c3.8 3.4 3.8 9.4 0 12.8" strokeLinecap="round" />
      <path d="M14.4 3c5.2 4.6 5.2 13.4 0 18" strokeLinecap="round" />
    </svg>
  );
}
