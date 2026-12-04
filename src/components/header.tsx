"use client";

import Link from "next/link";
import { useState } from "react";
import { Mark } from "@/components/mark";
import { WalletButton } from "@/components/wallet-button";

const links = [
  { href: "/#flow", label: "Flow" },
  { href: "/#products", label: "Products" },
  { href: "/app", label: "Escrow" },
];

export function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-[#070807]/85 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-5">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 text-white" onClick={() => setOpen(false)}>
          <Mark className="h-11 w-11 shrink-0 sm:h-14 sm:w-14" />
          <span className="truncate font-display text-xl uppercase leading-none tracking-wide sm:text-2xl">PactGuard</span>
        </Link>
        <nav className="hidden items-center gap-8 text-base font-medium text-zinc-300 md:flex">
          {links.map((link) =>
            link.href.startsWith("/#") ? (
              <a key={link.href} href={link.href} className="hover:text-white">
                {link.label}
              </a>
            ) : (
              <Link key={link.href} href={link.href} className="hover:text-white">
                {link.label}
              </Link>
            ),
          )}
        </nav>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Link
            href="/app/new"
            className="hidden rounded-xl border border-[#c8ff3a]/50 px-5 py-3 text-base font-semibold text-[#c8ff3a] md:inline-flex"
          >
            New pact
          </Link>
          <WalletButton />
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-white md:hidden"
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>
      {open ? (
        <nav className="mx-auto grid w-full max-w-6xl gap-2 px-4 pb-4 md:hidden">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-xl px-3 py-3 text-base font-medium text-zinc-200 hover:bg-white/5"
              onClick={() => setOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/app/new"
            className="rounded-xl border border-[#c8ff3a]/50 px-3 py-3 text-center text-base font-semibold text-[#c8ff3a]"
            onClick={() => setOpen(false)}
          >
            New pact
          </Link>
        </nav>
      ) : null}
    </header>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
    </svg>
  );
}
