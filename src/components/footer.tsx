"use client";

import Link from "next/link";
import { Logo } from "@/components/mark";
import { requestPayChooser } from "@/lib/pay-open";

const columns = [
  {
    title: "Product",
    links: [
      { href: "/app", label: "Escrow" },
      { href: "/pay", label: "Pay" },
      { href: "/verify", label: "Verify" },
    ],
  },
  {
    title: "Platform",
    links: [
      { href: "/risk", label: "Risk" },
      { href: "/reputation", label: "Reputation" },
      { href: "/card", label: "Card" },
      { href: "/api", label: "API" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="no-print mt-auto hidden border-t border-white/10 md:block">
      <div className="mx-auto flex w-full max-w-4xl items-start justify-between gap-10 px-6 py-8">
        <div className="max-w-[220px] shrink-0">
          <Link href="/" className="inline-flex items-center">
            <Logo className="h-5 w-auto" />
          </Link>
          <p className="mt-3 text-xs leading-5 text-zinc-400">
            AI-powered programmable escrow. The review is advisory. Only the client releases funds.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-x-10">
          {columns.map((column) => (
            <div key={column.title}>
              <p className="text-[11px] font-semibold uppercase leading-5 tracking-[0.16em] text-white">{column.title}</p>
              <ul className="mt-3 grid gap-2 text-sm">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      className="text-zinc-300 hover:text-white"
                      href={link.href}
                      onClick={link.href === "/pay" ? () => requestPayChooser() : undefined}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
