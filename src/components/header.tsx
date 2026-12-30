"use client";

import Link from "next/link";
import { Logo } from "@/components/mark";
import { useTheme } from "@/components/theme";
import { WalletProfilePanel } from "@/components/profile-card";
import { WalletButton } from "@/components/wallet-button";
import { requestPayChooser } from "@/lib/pay-open";

const links = [
  { href: "/#flow", label: "Flow" },
  { href: "/app", label: "Escrow" },
  { href: "/pay", label: "Pay" },
  { href: "/verify", label: "Verify" },
  { href: "/risk", label: "Risk" },
  { href: "/reputation", label: "Reputation" },
  { href: "/card", label: "Card" },
  { href: "/api", label: "API" },
];

export function Header() {
  const { theme, setTheme } = useTheme();

  return (
    <header className="no-print sticky top-0 z-40 border-b border-white/5 bg-[#0b0d0a]/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-2 px-4 md:h-auto md:px-6 md:py-5">
        <Link href="/" className="flex min-w-0 shrink items-center">
          <Logo className="h-7 w-auto max-w-[9.5rem] sm:h-10 sm:max-w-none" />
        </Link>
        <nav className="hidden items-center gap-4 text-sm font-medium text-zinc-300 lg:flex">
          {links.map((link) =>
            link.href.startsWith("/#") ? (
              <a key={link.href} href={link.href} className="hover:text-white">
                {link.label}
              </a>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                className="hover:text-white"
                onClick={link.href === "/pay" ? () => requestPayChooser() : undefined}
              >
                {link.label}
              </Link>
            ),
          )}
        </nav>
        <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 text-white sm:h-11 sm:w-11"
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          >
            <SunIcon />
            <MoonIcon />
          </button>
          <Link
            href="/app/new"
            className="hidden rounded-xl border border-[#c6f000]/50 px-5 py-3 text-base font-semibold text-[#c6f000] md:inline-flex"
          >
            New pact
          </Link>
          <WalletButton />
        </div>
      </div>
      <WalletProfilePanel />
    </header>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" className="icon-for-dark h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M18 6l-1.4 1.4M7.4 16.6 6 18" strokeLinecap="round" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="icon-for-light h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M16.5 13.2A6.2 6.2 0 0 1 10.8 4.5 6.5 6.5 0 1 0 19.5 13.2a6.2 6.2 0 0 1-3 0Z" strokeLinejoin="round" />
    </svg>
  );
}

