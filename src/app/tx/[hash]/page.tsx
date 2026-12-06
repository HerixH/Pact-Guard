import Link from "next/link";
import { MaterialCard } from "@/components/material-card";
import { shortAddress } from "@/lib/format";
import { confirmTransaction } from "@/lib/tx-confirm";
import { formatUsdc } from "@/lib/usdc";

export const dynamic = "force-dynamic";

export default async function TransactionPage({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  const result = await confirmTransaction(decodeURIComponent(hash));
  const explorer = isExplorerHash(result.hash) ? `https://sepolia.basescan.org/tx/${result.hash}` : "";

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Transaction</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">This page confirms the hash on Base Sepolia.</p>

      <MaterialCard highlight className="mt-8">
        {result.found ? (
          <>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">{result.success ? "Confirmed" : "Failed"}</p>
            <p className="mt-3 text-2xl font-semibold text-white">{result.title}</p>
            {result.amount !== null ? <p className="mt-3 text-lg font-semibold text-[#c6f000]">{formatUsdc(result.amount)} USDC</p> : null}
            <p className="mt-3 text-sm leading-6 text-zinc-300">{result.detail}</p>
            {result.from ? <p className="mt-4 text-sm text-zinc-400">From {shortAddress(result.from)}</p> : null}
            {result.to ? <p className="mt-1 text-sm text-zinc-400">To {shortAddress(result.to)}</p> : null}
            {result.note ? <p className="mt-4 text-sm text-white">{result.note}</p> : null}
            <p className="mt-4 break-all font-mono text-xs text-zinc-500">{result.hash}</p>
          </>
        ) : (
          <>
            <p className="text-2xl font-semibold text-white">{result.reason === "invalid" ? "That is not a transaction hash" : "Not on Base Sepolia yet"}</p>
            <p className="mt-3 text-sm leading-6 text-zinc-300">
              {result.reason === "invalid"
                ? "Open the hash from Pay or from the pact after the wallet confirms."
                : "The wallet may already show the transfer. Base Sepolia has not published this hash to PactGuard yet. Refresh in a moment."}
            </p>
            {result.reason === "missing" ? <p className="mt-4 break-all font-mono text-xs text-zinc-500">{result.hash}</p> : null}
          </>
        )}
      </MaterialCard>

      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        <Link className="text-[#c6f000] underline-offset-4 hover:underline" href="/pay">
          Back to Pay
        </Link>
        {explorer ? (
          <a className="text-[#c6f000] underline-offset-4 hover:underline" href={explorer} target="_blank" rel="noreferrer">
            Read it on Basescan
          </a>
        ) : null}
      </div>
    </main>
  );
}

function isExplorerHash(value: string): boolean {
  return /^0x[0-9a-fA-F]{64}$/.test(value);
}
