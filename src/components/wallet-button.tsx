"use client";

import { usePathname, useRouter } from "next/navigation";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { baseSepolia } from "wagmi/chains";
import { useWalletProfile } from "@/components/profile-card";

export function WalletButton({ className = "", label = "Connect wallet" }: { className?: string; label?: string }) {
  const { profile, setEditing } = useWalletProfile();
  const router = useRouter();
  const pathname = usePathname();
  const wide = className.includes("w-full");

  return (
    <ConnectButton.Custom>
      {({ account, chain, openAccountModal, openChainModal, openConnectModal, mounted }) => {
        const connected = Boolean(mounted && account && chain);
        const wrongNetwork = Boolean(connected && chain && (chain.unsupported || chain.id !== baseSepolia.id));
        const named = Boolean(connected && !wrongNetwork && profile?.name);

        return (
          <button
            type="button"
            onClick={() => {
              if (!connected) openConnectModal();
              else if (wrongNetwork) openChainModal();
              else openAccountModal();
            }}
            className={`inline-flex items-center justify-center rounded-xl bg-[#c6f000] px-3 py-2 text-sm font-semibold text-black hover:bg-[#e4ff5e] sm:px-4 sm:py-2.5 sm:text-base ${wide ? "w-full" : ""} ${named ? "gap-3" : ""}`}
          >
            {!connected ? (
              <>
                <span className="sm:hidden">Connect</span>
                <span className="hidden sm:inline">{label}</span>
              </>
            ) : wrongNetwork ? (
              <>
                <span className="sm:hidden">Connect</span>
                <span className="hidden sm:inline">{label}</span>
              </>
            ) : named ? (
              <span className="min-w-0 text-left leading-tight">
                <span className="block truncate">{profile?.name}</span>
                <span className="block truncate text-[11px] font-medium opacity-70">{account?.displayName}</span>
              </span>
            ) : (
              account?.displayName
            )}
            {named ? (
              <span
                role="presentation"
                className="text-[11px] font-medium opacity-60 hover:opacity-100"
                onClick={(event) => {
                  event.stopPropagation();
                  setEditing(true);
                  if (pathname !== "/app") router.push("/app");
                }}
              >
                Edit
              </span>
            ) : null}
          </button>
        );
      }}
    </ConnectButton.Custom>
  );
}
