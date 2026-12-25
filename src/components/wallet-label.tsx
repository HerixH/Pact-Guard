"use client";

import { useEffect, useState } from "react";
import { isAddress } from "viem";
import { partyLine, shortAddress } from "@/lib/format";

const cache = new Map<string, Promise<string | null>>();

export function lookupBasename(wallet: string): Promise<string | null> {
  const key = wallet.toLowerCase();
  const existing = cache.get(key);
  if (existing) return existing;
  const pending = fetch(`/api/basename?wallet=${wallet}`)
    .then((response) => (response.ok ? response.json() : { name: null }))
    .then((data: { name?: string | null }) => data.name?.trim() || null)
    .catch(() => null);
  cache.set(key, pending);
  return pending;
}

export function useBasename(wallet?: string | null) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!wallet || !isAddress(wallet)) {
      setName(null);
      return;
    }
    let cancelled = false;
    lookupBasename(wallet).then((value) => {
      if (!cancelled) setName(value);
    });
    return () => {
      cancelled = true;
    };
  }, [wallet]);
  return name;
}

export function WalletLabel({
  address,
  savedName,
  short = true,
}: {
  address: string;
  savedName?: string | null;
  short?: boolean;
}) {
  const basename = useBasename(address);
  const saved = savedName?.trim();
  if (saved) return <>{partyLine(saved, address)}</>;
  if (basename) return <>{short ? `${basename} · ${shortAddress(address)}` : `${basename} · ${address}`}</>;
  return <>{short ? shortAddress(address) : address}</>;
}
