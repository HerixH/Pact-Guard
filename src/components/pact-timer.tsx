"use client";

import { useEffect, useState } from "react";
import { PREVIOUS_ESCROW_ADDRESS } from "@/lib/config";
import { timeoutDeadline, timerFace, timerKind } from "@/lib/timeout";

export type PactClockView = {
  enforceable: boolean;
  disputeWindow: number;
  responseWindow: number;
  waitingSince: number[];
};

export function useNowSeconds() {
  const [nowSeconds, setNowSeconds] = useState<number | null>(null);
  useEffect(() => {
    setNowSeconds(Math.floor(Date.now() / 1000));
    const timer = window.setInterval(() => setNowSeconds(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return nowSeconds;
}

export function usePactClock(pactId: string | number | null, refreshKey = 0, escrow?: string | null) {
  const [clock, setClock] = useState<PactClockView | null>(null);
  const [loading, setLoading] = useState(Boolean(pactId));
  useEffect(() => {
    if (pactId === null || pactId === "") {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const query = escrow ? `?escrow=${encodeURIComponent(escrow)}` : "";
    fetch(`/api/pacts/${pactId}/clock${query}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: PactClockView | null) => {
        if (!cancelled) {
          setClock(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setClock(null);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [pactId, refreshKey, escrow]);
  return { clock, loading };
}

export function PactTimer({
  status,
  waitingSince,
  disputeWindow,
  responseWindow,
  nowSeconds,
  enforceable,
  compact = false,
}: {
  status: number;
  waitingSince: number;
  disputeWindow: number;
  responseWindow: number;
  nowSeconds: number | null;
  enforceable: boolean;
  compact?: boolean;
}) {
  const deadline = timeoutDeadline(status, waitingSince, disputeWindow, responseWindow);
  if (!deadline) return null;
  const ended = nowSeconds !== null && nowSeconds >= deadline;
  const note = ended
    ? enforceable
      ? "The waiting time has ended. The USDC can return to the client."
      : "This timer has ended. This escrow keeps the USDC until a party acts."
    : status === 5
      ? "Time left while this dispute is open."
      : "Time left for a response on this milestone.";
  return (
    <div className={compact ? "mt-3" : "rounded-2xl border border-[#c6f000]/40 bg-black/30 px-4 py-3"}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">{timerKind(status)}</p>
      <p className={`mt-1 font-display tracking-wide text-[#c6f000] ${compact ? "text-2xl" : "text-2xl sm:text-3xl"}`}>
        {nowSeconds === null ? "--:--:--" : timerFace(deadline, nowSeconds)}
      </p>
      {compact ? null : <p className="mt-1 text-xs leading-5 text-zinc-400">{note}</p>}
    </div>
  );
}

export function PactCardTimer({ pactId, statuses, escrow }: { pactId: string; statuses: readonly (bigint | number)[]; escrow?: string | null }) {
  const { clock, loading } = usePactClock(pactId, 0, escrow);
  const nowSeconds = useNowSeconds();
  const index = statuses.findIndex((status) => {
    const value = Number(status);
    return value === 5 || value === 1 || value === 2;
  });
  if (index < 0) return null;
  if (escrow && escrow.toLowerCase() === PREVIOUS_ESCROW_ADDRESS.toLowerCase()) return null;
  if (!clock) {
    return loading ? <p className="mt-3 font-display text-2xl tracking-wide text-[#c6f000]">--:--:--</p> : null;
  }
  if (!clock.enforceable) return null;
  return (
    <PactTimer
      compact
      status={Number(statuses[index])}
      waitingSince={clock.waitingSince[index] ?? 0}
      disputeWindow={clock.disputeWindow}
      responseWindow={clock.responseWindow}
      nowSeconds={nowSeconds}
      enforceable={clock.enforceable}
    />
  );
}
