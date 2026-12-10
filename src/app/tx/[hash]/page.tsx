import Link from "next/link";
import { headers } from "next/headers";
import { ClosableCard } from "@/components/closable-card";
import { SendReceipt } from "@/components/send-receipt";
import { shortAddress } from "@/lib/format";
import { receiptQr } from "@/lib/receipt-qr";
import { confirmTransaction } from "@/lib/tx-confirm";
import { formatUsdc } from "@/lib/usdc";

export const dynamic = "force-dynamic";

export default async function TransactionPage({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  const result = await confirmTransaction(decodeURIComponent(hash));
  const explorer = isExplorerHash(result.hash) ? `https://sepolia.basescan.org/tx/${result.hash}` : "";
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") || headerList.get("host") || "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
  const qr = result.found ? receiptQr(`${proto}://${host}`, result.hash) : "";

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Transaction</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">This page confirms the hash on Base Sepolia.</p>

      <ClosableCard openLabel="Open receipt">
        {result.found ? (
          <>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">{result.success ? "Confirmed" : "Failed"}</p>
            <p className="mt-3 text-2xl font-semibold text-white">{result.title}</p>
            {result.amount !== null ? <p className="mt-3 text-lg font-semibold text-[#c6f000]">{formatUsdc(result.amount)} USDC</p> : null}
            <p className="mt-3 text-sm leading-6 text-zinc-300">{result.detail}</p>
            {result.from ? <p className="mt-4 text-sm text-zinc-400">From {shortAddress(result.from)}</p> : null}
            {result.to ? <p className="mt-1 text-sm text-zinc-400">To {shortAddress(result.to)}</p> : null}
            <div className="mt-5 flex items-start gap-4">
              <img src={qr} alt="Receipt QR code" width={144} height={144} className="h-36 w-36 shrink-0 rounded-lg bg-white p-1" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Note</p>
                <p className="mt-1 text-sm text-white">{result.note || "No note"}</p>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Transaction hash</p>
                {explorer ? (
                  <a href={explorer} target="_blank" rel="noreferrer" className="mt-1 block break-all font-mono text-xs text-[#c6f000] underline-offset-4 hover:underline">
                    {result.hash}
                  </a>
                ) : (
                  <p className="mt-1 break-all font-mono text-xs text-white">{result.hash}</p>
                )}
              </div>
            </div>
            <div className="mt-4">
              <SendReceipt txHash={result.hash} />
            </div>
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
      </ClosableCard>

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
