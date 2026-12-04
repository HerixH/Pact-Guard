import Link from "next/link";
import { Logo } from "@/components/mark";
import { FAUCETS } from "@/lib/config";

export function Footer() {
  return (
    <footer className="mt-auto hidden border-t border-white/10 md:block">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link href="/" className="inline-flex items-center">
            <Logo className="h-9 w-auto" />
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-6 text-zinc-400">
            AI-powered programmable escrow for trusted digital commerce. The review is advisory. Only the client releases funds.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Product</p>
          <ul className="mt-4 grid gap-3 text-sm">
            <li>
              <a className="text-zinc-300 hover:text-white" href="/#flow">
                How a pact moves
              </a>
            </li>
            <li>
              <a className="text-zinc-300 hover:text-white" href="/#products">
                Ecosystem
              </a>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/app">
                Escrow
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/app/new">
                New pact
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/pay">
                Pay
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/verify">
                Verify
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/risk">
                Risk
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/reputation">
                Reputation
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/api">
                API
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/api/docs">
                API docs
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Testnet</p>
          <ul className="mt-4 grid gap-3 text-sm">
            <li>
              <a className="text-zinc-300 hover:text-white" href={FAUCETS.eth} target="_blank" rel="noreferrer">
                Base Sepolia faucet
              </a>
            </li>
            <li>
              <a className="text-zinc-300 hover:text-white" href={FAUCETS.usdc} target="_blank" rel="noreferrer">
                Circle USDC faucet
              </a>
            </li>
          </ul>
          <p className="mt-4 text-sm leading-6 text-zinc-500">Base Sepolia only. Funds here are test USDC.</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Company</p>
          <ul className="mt-4 grid gap-3 text-sm">
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/about">
                About
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/privacy">
                Privacy
              </Link>
            </li>
            <li>
              <Link className="text-zinc-300 hover:text-white" href="/terms">
                Terms and conditions
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-5 text-xs uppercase tracking-[0.16em] text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>PactGuard MVP v0.1 · Base Sepolia · Testnet USDC only</p>
          <nav className="flex flex-wrap gap-x-4 gap-y-2 normal-case tracking-normal">
            <Link className="hover:text-white" href="/about">
              About
            </Link>
            <Link className="hover:text-white" href="/privacy">
              Privacy
            </Link>
            <Link className="hover:text-white" href="/terms">
              Terms
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
