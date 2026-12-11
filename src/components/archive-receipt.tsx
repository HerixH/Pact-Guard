"use client";

import { useEffect, useState } from "react";
import { useAccount } from "wagmi";

export function ArchiveReceipt({ txHash }: { txHash: string }) {
  const { address } = useAccount();
  const [stored, setStored] = useState(false);

  useEffect(() => {
    if (!address) {
      setStored(false);
      return;
    }
    const raw = window.localStorage.getItem(`pactguard-receipts:${address.toLowerCase()}`);
    if (!raw) {
      setStored(false);
      return;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      setStored(Array.isArray(parsed) && parsed.includes(txHash));
    } catch {
      setStored(false);
    }
  }, [address, txHash]);

  function toggle() {
    if (!address) return;
    const key = `pactguard-receipts:${address.toLowerCase()}`;
    const raw = window.localStorage.getItem(key);
    let current: string[] = [];
    try {
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      current = Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
    } catch {
      current = [];
    }
    const next = current.includes(txHash) ? current.filter((item) => item !== txHash) : [...current, txHash];
    window.localStorage.setItem(key, JSON.stringify(next));
    setStored(next.includes(txHash));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:border-[#c6f000]/50"
    >
      {stored ? "Unarchive" : "Archive"}
    </button>
  );
}
