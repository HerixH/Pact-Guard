"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { FAUCETS } from "@/lib/config";
import { requestPayChooser } from "@/lib/pay-open";

const tabs = [
  { href: "/", label: "Home", match: (path: string) => path === "/" },
  { href: "/app", label: "Escrow", match: (path: string) => path.startsWith("/app") },
  { href: "/pay", label: "Pay", match: (path: string) => path.startsWith("/pay") },
  { href: "/reputation", label: "Reputation", match: (path: string) => path.startsWith("/reputation") },
] as const;

const morePaths = ["/verify", "/risk", "/card", "/api", "/app/new", "/about", "/privacy", "/terms"];

export function TabBar() {
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  const moreActive = more || morePaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  return (
    <>
      {more ? (
        <button
          type="button"
          className="no-print fixed inset-0 z-40 bg-black/50 md:hidden"
          aria-label="Close more"
          onClick={() => setMore(false)}
        />
      ) : null}
      {more ? (
        <div className="no-print fixed inset-x-3 z-50 rounded-2xl border border-white/10 bg-[#141816] p-3 shadow-2xl md:hidden bottom-[calc(4.75rem+env(safe-area-inset-bottom))]">
          <p className="px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">More</p>
          <div className="grid gap-1">
            <MoreLink href="/verify" onClick={() => setMore(false)}>
              Verify
            </MoreLink>
            <MoreLink href="/risk" onClick={() => setMore(false)}>
              Risk
            </MoreLink>
            <MoreLink href="/card" onClick={() => setMore(false)}>
              Card
            </MoreLink>
            <MoreLink href="/api" onClick={() => setMore(false)}>
              API
            </MoreLink>
            <MoreLink href="/api/docs" onClick={() => setMore(false)}>
              API docs
            </MoreLink>
            <MoreLink href="/app/new" onClick={() => setMore(false)}>
              New pact
            </MoreLink>
            <MoreLink href="/about" onClick={() => setMore(false)}>
              About
            </MoreLink>
            <MoreLink href="/privacy" onClick={() => setMore(false)}>
              Privacy
            </MoreLink>
            <MoreLink href="/terms" onClick={() => setMore(false)}>
              Terms
            </MoreLink>
            <MoreLink href={FAUCETS.eth} external>
              Base Sepolia faucet
            </MoreLink>
            <MoreLink href={FAUCETS.usdc} external>
              Circle USDC faucet
            </MoreLink>
          </div>
        </div>
      ) : null}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-[#0b0d0a]/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        aria-label="App"
      >
        <div className="grid h-14 grid-cols-5 items-stretch">
          {tabs.map((tab) => {
            const active = tab.match(pathname);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[10px] font-semibold leading-none ${active ? "text-[#c6f000]" : "text-zinc-400"}`}
                onClick={() => {
                  setMore(false);
                  if (tab.href === "/pay") requestPayChooser();
                }}
              >
                <TabIcon name={tab.label} />
                <span className="max-w-full truncate">{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className={`flex min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[10px] font-semibold leading-none ${moreActive ? "text-[#c6f000]" : "text-zinc-400"}`}
            aria-expanded={more}
            onClick={() => setMore((value) => !value)}
          >
            <MoreIcon />
            <span className="max-w-full truncate">More</span>
          </button>
        </div>
      </nav>
    </>
  );
}

function MoreLink({
  href,
  children,
  onClick,
  external = false,
}: {
  href: string;
  children: string;
  onClick?: () => void;
  external?: boolean;
}) {
  const className = "rounded-xl px-3 py-3 text-sm font-medium text-zinc-200 hover:bg-white/5";
  if (external) {
    return (
      <a className={className} href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link className={className} href={href} onClick={onClick}>
      {children}
    </Link>
  );
}

function TabIcon({ name }: { name: "Home" | "Escrow" | "Pay" | "Reputation" }) {
  const className = "h-6 w-6";
  if (name === "Home") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5Z" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === "Pay") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M5 8h14v10H5z" />
        <path d="M5 12h14M15 15h2" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === "Reputation") {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <circle cx="12" cy="9" r="3.2" />
        <path d="M6.5 19c.8-3 2.8-4.5 5.5-4.5s4.7 1.5 5.5 4.5" strokeLinecap="round" />
        <path d="m16.2 6.2 1.1 1.1 2.2-2.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M8 8.5h5.2a3.2 3.2 0 0 1 0 6.4H8V8.5Z" />
      <path d="M13.2 8.5H18a3.2 3.2 0 0 1 0 6.4h-4.8" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true">
      <circle cx="6" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="18" cy="12" r="1.6" />
    </svg>
  );
}
