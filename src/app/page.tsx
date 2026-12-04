import Link from "next/link";
import { MaterialCard } from "@/components/material-card";
import { IconBadge } from "@/components/ui";
import { flow, products } from "@/lib/content";

export default function HomePage() {
  return (
    <main>
      <section className="mx-auto flex max-w-5xl flex-col items-center px-4 pt-10 text-center sm:px-5 md:pt-20">
        <h1 className="w-full font-display text-[clamp(2.15rem,11vw,6rem)] uppercase leading-[0.88] text-white">PactGuard</h1>
        <p className="mt-6 max-w-3xl text-xl font-semibold leading-tight text-white sm:text-3xl md:text-4xl">
          The trust infrastructure for digital commerce.
        </p>
        <p className="mt-5 max-w-2xl text-sm leading-6 text-zinc-400 sm:text-base">
          AI-powered programmable escrow. PactGuard protects digital agreements by combining AI-powered verification
          with blockchain-based escrow and settlement.
        </p>
        <div className="mt-8 flex w-full max-w-md flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
          <Link href="/app/new" className="rounded-xl bg-[#c8ff3a] px-6 py-3.5 text-center text-sm font-semibold text-black">
            Start a pact
          </Link>
          <Link href="/app" className="rounded-xl border border-[#c8ff3a]/50 px-6 py-3.5 text-center text-sm font-semibold text-[#c8ff3a]">
            Open escrow
          </Link>
        </div>
      </section>

      <section className="mx-auto mt-10 grid max-w-5xl items-stretch gap-4 px-4 sm:px-5 md:mt-14 md:grid-cols-3">
        <MaterialCard>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Agreement</p>
          <p className="mt-1 text-lg font-semibold text-white">AI structures the deal</p>
          <div className="py-8">
            <IconBadge>
              <DocumentIcon />
            </IconBadge>
            <p className="mt-4 text-center text-sm text-zinc-400">A brief becomes milestones with acceptance criteria.</p>
          </div>
        </MaterialCard>
        <MaterialCard highlight>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Escrow</p>
          <p className="mt-1 text-lg font-semibold text-white">Stablecoins stay locked</p>
          <div className="py-8">
            <IconBadge>
              <ShieldIcon />
            </IconBadge>
            <p className="mt-4 text-center text-sm text-zinc-300">
              Testnet USDC sits in the contract until the client releases a milestone.
            </p>
          </div>
          <Link href="/app" className="mt-auto flex w-full items-center justify-center rounded-xl bg-[#c8ff3a] px-4 py-3 text-sm font-semibold text-black">
            Open escrow
          </Link>
        </MaterialCard>
        <MaterialCard>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Release</p>
          <p className="mt-1 text-lg font-semibold text-white">Client approves payment</p>
          <div className="py-8">
            <IconBadge>
              <NodesIcon />
            </IconBadge>
            <p className="mt-4 text-center text-sm text-zinc-400">PactGuard asks if the work was delivered. Agreeing releases it from your wallet.</p>
          </div>
        </MaterialCard>
      </section>

      <section id="flow" className="mx-auto mt-14 max-w-6xl px-4 sm:px-5 md:mt-16">
        <h2 className="font-display text-2xl uppercase tracking-wide text-white sm:text-3xl">How a pact moves</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {flow.map((item) => (
            <MaterialCard key={item.step}>
              <p className="text-xs font-semibold text-[#c8ff3a]">{item.step}</p>
              <p className="mt-3 text-base font-semibold text-white">{item.title}</p>
              <p className="mt-2 text-sm leading-5 text-zinc-400">{item.detail}</p>
            </MaterialCard>
          ))}
        </div>
      </section>

      <section id="products" className="mx-auto mt-14 max-w-6xl px-4 pb-16 sm:px-5 md:mt-16 md:pb-20">
        <h2 className="font-display text-2xl uppercase tracking-wide text-white sm:text-3xl">Product ecosystem</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
          The first product is freelancer escrow. The rest of the stack is on the roadmap.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <MaterialCard key={product.name} highlight={product.available}>
              <div className="flex items-start justify-between gap-3">
                <p className="text-lg font-semibold text-white">{product.name}</p>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${product.available ? "bg-[#c8ff3a] text-black" : "bg-white/10 text-zinc-300"}`}>
                  {product.available ? "Available" : "Coming"}
                </span>
              </div>
              <p className="mt-4 text-sm text-zinc-400">{product.detail}</p>
            </MaterialCard>
          ))}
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

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M12 3 19 5.5v6.2c0 4.2-2.8 7.2-7 8.8-4.2-1.6-7-4.6-7-8.8V5.5L12 3Z" />
      <path d="m9 12 2 2 4-4.5" />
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
