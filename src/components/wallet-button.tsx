"use client";

import { useEffect, useState } from "react";
import { useConnectModal } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { useWalletProfile } from "@/components/profile-card";
import { useBasename } from "@/components/wallet-label";
import { shortAddress } from "@/lib/format";

export function WalletButton({ className = "", label = "Connect wallet" }: { className?: string; label?: string }) {
  const { profile, setPanelOpen } = useWalletProfile();
  const { address } = useAccount();
  const { openConnectModal } = useConnectModal();
  const wide = className.includes("w-full");
  const [mounted, setMounted] = useState(false);
  const basename = useBasename(mounted ? address : null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const connected = Boolean(mounted && address);
  const shownName = basename || profile?.name || "";
  const named = Boolean(connected && shownName);

  return (
    <button
      type="button"
      onClick={() => {
        if (!connected) {
          openConnectModal?.();
          return;
        }
        setPanelOpen(true);
      }}
      className={`inline-flex items-center justify-center rounded-xl bg-[#c6f000] px-3 py-2 text-sm font-semibold text-black hover:bg-[#e4ff5e] sm:px-4 sm:py-2.5 sm:text-base ${wide ? "w-full" : ""}`}
    >
      {!connected ? (
        <>
          <span className="sm:hidden">Connect</span>
          <span className="hidden sm:inline">{label}</span>
        </>
      ) : named ? (
        <span className="min-w-0 text-left leading-tight">
          <span className="block truncate">{shownName}</span>
          <span className="block truncate text-[11px] font-medium opacity-70">{address ? shortAddress(address) : ""}</span>
        </span>
      ) : (
        address ? shortAddress(address) : label
      )}
    </button>
  );
}
