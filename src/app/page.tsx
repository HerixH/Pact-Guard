import Link from "next/link";
import { Mark } from "@/components/mark";
import { MaterialCard } from "@/components/material-card";
import { IconBadge } from "@/components/ui";
import { flow, products } from "@/lib/content";
import { formatUsdc } from "@/lib/usdc";
import { baseStats } from "@/lib/volume";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const stats = await baseStats();
  return (
    <main>
      <section className="mx-auto flex max-w-5xl flex-col items-center px-4 pt-8 text-center sm:px-5 md:pt-10">
        <Mark className="h-14 w-14 sm:h-16 sm:w-16" />
        <h1 className="mt-3 w-full font-display text-[clamp(2rem,6vw,3.25rem)] uppercase leading-[0.92] text-white">PactGuard</h1>
        <p className="mt-3 max-w-2xl text-xl font-semibold leading-tight tracking-[-0.02em] text-white sm:text-2xl">
          The trust infrastructure for digital commerce.
        </p>
        <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-400">
          AI-powered programmable escrow. PactGuard protects digital agreements by combining AI-powered verification
          with blockchain-based escrow and settlement.
        </p>
        <div className="mt-5 flex w-full max-w-md flex-col gap-2 sm:max-w-none sm:flex-row sm:justify-center">
          <Link href="/app/new" className="inline-flex items-center justify-center rounded-full bg-[#c6f000] px-5 py-2.5 text-sm font-semibold text-black">
            Start a pact
          </Link>
          <Link href="/app" className="inline-flex items-center justify-center rounded-full border border-[#c6f000]/50 px-5 py-2.5 text-sm font-semibold text-[#c6f000]">
            Open escrow
          </Link>
        </div>
        <div className="mt-6 w-full max-w-2xl rounded-[28px] border border-black/10 bg-white px-5 py-4 text-left text-black shadow-[0_18px_50px_rgba(0,0,0,0.08)]">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em]">Transacted on Base</p>
              <p className="mt-1 text-sm">Pay and escrow on Base.</p>
            </div>
            <span className="rounded-full bg-black/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]">
              Base
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-black/55">Volume on the blockchain</p>
              <p className="mt-1 font-display text-3xl leading-none">
                {formatUsdc(stats.volume)}
                <span className="ml-2 align-middle font-sans text-sm font-semibold tracking-normal">USDC</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-black/55">Settlement</p>
              <p className="mt-1 font-display text-3xl leading-none">
                {stats.settlementSeconds}
                <span className="ml-1 align-middle font-sans text-sm font-semibold tracking-normal">s</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-6xl px-4 sm:px-5 md:mt-14">
        <nav aria-label="Products" className="mb-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center sm:gap-3">
          {products.map((product) =>
            "href" in product ? (
              <Link
                key={product.name}
                href={product.href}
                className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#141816] px-2 py-4 text-center font-display text-xl uppercase leading-none text-[#c6f000] sm:min-h-36 sm:w-[calc(50%-0.375rem)] sm:gap-3 sm:px-4 sm:py-6 sm:text-4xl lg:min-h-44 lg:w-[calc((100%-1.5rem)/3)]"
              >
                <Mark className="h-8 w-8 sm:h-16 sm:w-16 lg:h-20 lg:w-20" />
                {product.name.replace("PactGuard ", "")}
              </Link>
            ) : null,
          )}
        </nav>
        <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <MaterialCard>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Agreement</p>
          <p className="mt-1 text-lg font-semibold text-white">AI structures the deal</p>
          <div className="py-4 sm:py-8">
            <IconBadge>
              <DocumentIcon />
            </IconBadge>
            <p className="mt-3 text-center text-sm text-zinc-400 sm:mt-4">A brief becomes milestones with acceptance criteria.</p>
          </div>
        </MaterialCard>
        <MaterialCard highlight>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Escrow</p>
          <p className="mt-1 text-lg font-semibold text-white">Stablecoins stay locked</p>
          <div className="py-4 sm:py-8">
            <IconBadge>
              <Mark className="h-8 w-8 sm:h-10 sm:w-10" />
            </IconBadge>
            <p className="mt-3 text-center text-sm text-zinc-300 sm:mt-4">
              Testnet USDC sits in the contract until the client releases a milestone.
            </p>
          </div>
          <Link href="/app" className="mt-auto flex w-full items-center justify-center rounded-xl bg-[#c6f000] px-4 py-3 text-sm font-semibold text-black">
            Open escrow
          </Link>
        </MaterialCard>
        <MaterialCard>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Release</p>
          <p className="mt-1 text-lg font-semibold text-white">Client approves payment</p>
          <div className="py-4 sm:py-8">
            <IconBadge>
              <NodesIcon />
            </IconBadge>
            <p className="mt-3 text-center text-sm text-zinc-400 sm:mt-4">PactGuard asks if the work was delivered. Agreeing releases it from your wallet.</p>
          </div>
        </MaterialCard>
        </div>
      </section>

      <section id="flow" className="mx-auto mt-14 max-w-6xl px-4 sm:px-5 md:mt-16">
        <h2 className="font-display text-2xl uppercase tracking-wide text-white sm:text-3xl">How a pact moves</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {flow.map((item) => (
            <MaterialCard key={item.step}>
              <p className="text-xs font-semibold text-[#c6f000]">{item.step}</p>
              <p className="mt-3 text-base font-semibold text-white">{item.title}</p>
              <p className="mt-2 text-sm leading-5 text-zinc-400">{item.detail}</p>
            </MaterialCard>
          ))}
        </div>
      </section>

      <section id="products" className="mx-auto mt-14 max-w-6xl px-4 pb-16 sm:px-5 md:mt-16 md:pb-20">
        <h2 className="font-display text-2xl uppercase tracking-wide text-white sm:text-3xl">Product ecosystem</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
          Escrow, Pay, Verify, Risk, Reputation, Card, and the API run on Base Sepolia.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const card = (
              <MaterialCard key={product.name} highlight={product.available}>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-lg font-semibold text-white">{product.name}</p>
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${product.available ? "bg-[#c6f000] text-black" : "bg-white/10 text-zinc-300"}`}>
                    {product.available ? "Available" : "Coming"}
                  </span>
                </div>
                <p className="mt-4 text-sm text-zinc-400">{product.detail}</p>
              </MaterialCard>
            );
            return "href" in product ? (
              <Link key={product.name} href={product.href} className="block h-full">
                {card}
              </Link>
            ) : (
              card
            );
          })}
        </div>
      </section>
    </main>
  );
}

function DocumentIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9.5A1.5 1.5 0 0 1 5.5 20V5A1.5 1.5 0 0 1 7 3.5Z" />
      <path d="M14 3.8V8h4.2M8.5 12h7M8.5 15.5h7" />
    </svg>
  );
}

function NodesIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="6" cy="12" r="2" />
      <circle cx="18" cy="6" r="2" />
      <circle cx="18" cy="18" r="2" />
      <path d="m8 11 8-4M8 13l8 4" />
    </svg>
  );
}
