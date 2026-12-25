import Link from "next/link";
import { headers } from "next/headers";
import { ArchiveReceipt } from "@/components/archive-receipt";
import { ClosableCard } from "@/components/closable-card";
import { Logo } from "@/components/mark";
import { PrintReceipt } from "@/components/print-receipt";
import { SendReceipt } from "@/components/send-receipt";
import { reverseBasename, walletLine } from "@/lib/basename";
import { usdcAddress } from "@/lib/config";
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
  const [fromName, toName] = result.found
    ? await Promise.all([result.from ? reverseBasename(result.from) : null, result.to ? reverseBasename(result.to) : null])
    : [null, null];

  return (
    <main className="receipt-page mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="no-print font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Transaction</h1>
      <p className="no-print mt-4 max-w-xl text-sm leading-6 text-zinc-400">This page confirms the hash on Base Sepolia.</p>

      <ClosableCard openLabel="Open receipt">
        {result.found ? (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <Logo className="receipt-logo h-8" />
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">{result.success ? "Confirmed" : "Failed"}</p>
                <p className="receipt-title mt-2 text-2xl font-semibold text-white">{result.title}</p>
                {result.amount !== null ? <p className="receipt-amount mt-2 text-lg font-semibold text-[#c6f000]">{formatUsdc(result.amount)} USDC</p> : null}
              </div>
              <img src={qr} alt="Receipt QR code" width={112} height={112} className="receipt-qr h-28 w-28 shrink-0 rounded-lg bg-white p-1" />
            </div>
            <p className="receipt-detail mt-3 text-sm leading-6 text-zinc-300">{result.detail}</p>
            <dl className="mt-5 divide-y divide-white/10 border-y border-white/10">
              <ReceiptRow label="Status">{result.success ? "Confirmed on Base Sepolia" : "Failed on Base Sepolia"}</ReceiptRow>
              <ReceiptRow label="Amount">{result.amount !== null ? `${formatUsdc(result.amount)} USDC` : "No USDC moved"}</ReceiptRow>
              {result.pactId ? <ReceiptRow label="Pact">#{result.pactId}</ReceiptRow> : null}
              {result.milestone ? <ReceiptRow label="Milestone">{result.milestone}</ReceiptRow> : null}
              {result.escrow ? <ReceiptRow label="Escrow">{result.escrow}</ReceiptRow> : null}
              <ReceiptRow label="Network">Base Sepolia · chain 84532</ReceiptRow>
              <ReceiptRow label="Confirmed">{formatConfirmed(result.confirmedAt)}</ReceiptRow>
              <ReceiptRow label="Block">{result.blockNumber}</ReceiptRow>
              <ReceiptRow label="From">{result.from ? walletLine(fromName, result.from) : "—"}</ReceiptRow>
              <ReceiptRow label="To">{result.to ? walletLine(toName, result.to) : "—"}</ReceiptRow>
              <ReceiptRow label="Token">USDC</ReceiptRow>
              <ReceiptRow label="Token contract">{usdcAddress()}</ReceiptRow>
              <ReceiptRow label="Note">{result.note || "No note"}</ReceiptRow>
              <ReceiptRow label="Transaction hash">
                {explorer ? (
                  <a href={explorer} target="_blank" rel="noreferrer" className="text-[#c6f000] underline-offset-4 hover:underline">
                    {result.hash}
                  </a>
                ) : (
                  result.hash
                )}
              </ReceiptRow>
              <ReceiptRow label="Receipt">
                {proto}://{host}/tx/{result.hash}
              </ReceiptRow>
            </dl>
            <div className="no-print mt-4 flex flex-wrap items-start gap-2">
              <SendReceipt txHash={result.hash} />
              <PrintReceipt />
              <ArchiveReceipt txHash={result.hash} />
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

      <div className="no-print mt-6 flex flex-wrap gap-4 text-sm">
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

function ReceiptRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="receipt-row grid gap-1 py-2 sm:grid-cols-[9.5rem_1fr] sm:gap-4">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">{label}</dt>
      <dd className="break-all font-mono text-sm text-white">{children}</dd>
    </div>
  );
}

function formatConfirmed(seconds: number | null): string {
  if (!seconds) return "Block time unavailable";
  return `${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(seconds * 1000))} UTC`;
}

function isExplorerHash(value: string): boolean {
  return /^0x[0-9a-fA-F]{64}$/.test(value);
}
