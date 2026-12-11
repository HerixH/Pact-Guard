"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { erc20Abi, getAddress, isAddress } from "viem";
import { useAccount, usePublicClient, useReadContract, useSwitchChain, useWriteContract } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { Button, Field, TextArea } from "@/components/ui";
import { postJson } from "@/lib/client-api";
import { FAUCETS, usdcAddress } from "@/lib/config";
import { errorText } from "@/lib/errors";
import { isEmail, sameAddress, shortAddress } from "@/lib/format";
import { formatUsdc, parseUsdc } from "@/lib/usdc";

type Payment = {
  id: number;
  sender: string;
  recipient: string;
  amount: string;
  note: string;
  txHash: string;
  qr?: string;
};

type ReceiptFilter = "all" | "sent" | "received" | "archived";

const filters: { id: ReceiptFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "sent", label: "Sent" },
  { id: "received", label: "Received" },
  { id: "archived", label: "Archived" },
];

export default function PayPage() {
  const router = useRouter();
  const { address, isConnected, chainId } = useAccount();
  const publicClient = usePublicClient({ chainId: baseSepolia.id });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const token = usdcAddress();
  const [recipient, setRecipient] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(true);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ReceiptFilter>("all");
  const [archived, setArchived] = useState<string[]>([]);

  const balance = useReadContract({
    address: token,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    fetch(`/api/profile?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { profile?: { email?: string } | null } | null) => {
        if (!cancelled) setSenderEmail((current) => current || data?.profile?.email || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [address]);

  useEffect(() => {
    if (!isAddress(recipient)) return;
    let cancelled = false;
    fetch(`/api/profile?wallet=${recipient}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { profile?: { email?: string } | null } | null) => {
        if (!cancelled) setRecipientEmail((current) => current || data?.profile?.email || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [recipient]);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    fetch(`/api/pay?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : { payments: [] }))
      .then((data: { payments?: Payment[] }) => {
        if (!cancelled) setPayments(data.payments ?? []);
      })
      .catch(() => {
        if (!cancelled) setPayments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [address, notice]);

  useEffect(() => {
    if (!address) {
      setArchived([]);
      return;
    }
    const raw = window.localStorage.getItem(`pactguard-receipts:${address.toLowerCase()}`);
    if (!raw) {
      setArchived([]);
      return;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      setArchived(Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : []);
    } catch {
      setArchived([]);
    }
  }, [address]);

  const needle = query.trim().toLowerCase();
  const visible = payments.filter((payment) => {
    const stored = archived.includes(payment.txHash);
    if (filter === "archived") {
      if (!stored) return false;
    } else if (stored) {
      return false;
    } else if (filter === "sent" && !sameAddress(payment.sender, address)) {
      return false;
    } else if (filter === "received" && !sameAddress(payment.recipient, address)) {
      return false;
    }
    if (!needle) return true;
    return [payment.note, payment.txHash, payment.sender, payment.recipient, payment.amount].some((value) => value.toLowerCase().includes(needle));
  });

  async function send() {
    if (!address || !publicClient) return;
    setBusy(true);
    setNotice("");
    try {
      if (!isAddress(recipient)) throw new Error("Enter the recipient wallet address.");
      if (sameAddress(recipient, address)) throw new Error("Choose a different recipient.");
      if (!isEmail(senderEmail.trim().toLowerCase()) || !isEmail(recipientEmail.trim().toLowerCase())) {
        throw new Error("Enter a valid email, or leave it blank.");
      }
      const value = parseUsdc(amount);
      if (balance.data !== undefined && balance.data < value) {
        throw new Error("This wallet does not have enough testnet USDC. Use the faucet below.");
      }
      if (chainId !== baseSepolia.id) await switchChainAsync({ chainId: baseSepolia.id });
      setNotice("Confirm the USDC transfer in your wallet.");
      const tx = await writeContractAsync({
        address: token,
        abi: erc20Abi,
        functionName: "transfer",
        args: [getAddress(recipient), value],
      });
      setNotice("Waiting for Base Sepolia.");
      await publicClient.waitForTransactionReceipt({ hash: tx });
      try {
        await postJson("/api/pay", {
          txHash: tx,
          note: note.trim(),
          senderEmail: senderEmail.trim().toLowerCase(),
          recipientEmail: recipientEmail.trim().toLowerCase(),
        });
      } catch {
        // The transfer is already on Base Sepolia. The confirmation page reads that hash.
      }
      setRecipient("");
      setRecipientEmail("");
      setAmount("");
      setNote("");
      router.push(`/tx/${tx}`);
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Pay</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        Send testnet USDC from your wallet. This is a direct payment, not escrow. PactGuard does not hold the funds.
      </p>

      {!isConnected || !address ? (
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold text-white">Connect the paying wallet</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">The wallet you connect sends the USDC.</p>
          <div className="mt-6">
            <WalletButton className="w-full" label="Connect wallet" />
          </div>
        </MaterialCard>
      ) : (
        formOpen ? (
        <MaterialCard highlight className="mt-8">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm text-zinc-400">
              {shortAddress(address)} · {balance.data !== undefined ? `${formatUsdc(balance.data)} USDC` : "Reading USDC balance"} · Base Sepolia
            </p>
            <CardClose onClose={() => setFormOpen(false)} />
          </div>
          <div className="mt-4 grid gap-4">
            <Field label="Recipient wallet" value={recipient} placeholder="0x…" onChange={(event) => setRecipient(event.target.value.trim())} />
            <Field label="Your email" value={senderEmail} type="email" placeholder="you@example.com" hint="You are emailed when the payment confirms." onChange={(event) => setSenderEmail(event.target.value)} />
            <Field label="Recipient email" value={recipientEmail} type="email" placeholder="them@example.com" hint="They are emailed the same receipt. Leave blank if you do not have it." onChange={(event) => setRecipientEmail(event.target.value)} />
            <Field label="Amount in USDC" value={amount} inputMode="decimal" placeholder="25" onChange={(event) => setAmount(event.target.value)} />
            <TextArea label="Note" value={note} placeholder="What this payment is for." onChange={(event) => setNote(event.target.value)} />
            <Button disabled={busy} onClick={send}>
              {busy ? "Waiting for wallet…" : "Send USDC"}
            </Button>
          </div>
        </MaterialCard>
        ) : (
          <CardOpen label="Open payment" onOpen={() => setFormOpen(true)} />
        )
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {isConnected && address ? (
        <div className="mt-8">
          <Field label="Search receipts" value={query} placeholder="Note, hash, or wallet" onChange={(event) => setQuery(event.target.value)} />
          <div className="mt-4 flex flex-wrap gap-2">
            {filters.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${filter === item.id ? "bg-[#c6f000] text-black" : "border border-white/15 text-white"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid gap-2">
        {isConnected && address && visible.length === 0 ? (
          <p className="text-sm text-zinc-400">{payments.length === 0 ? "Receipts show here after a payment confirms." : "No receipts match this search or filter."}</p>
        ) : null}
        {visible.map((payment) => {
          const outgoing = sameAddress(payment.sender, address);
          return (
            <Link key={payment.id} href={`/tx/${payment.txHash}`} className="block rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c6f000]">
              <MaterialCard compact className="transition hover:border-[#c6f000]/50">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">{outgoing ? "Sent" : "Received"}</p>
                    <p className="mt-0.5 text-base font-semibold text-[#c6f000]">{formatUsdc(BigInt(payment.amount))} USDC</p>
                    <p className="truncate text-xs text-zinc-400">
                      {outgoing ? `To ${shortAddress(payment.recipient)}` : `From ${shortAddress(payment.sender)}`}
                      {payment.note ? ` · ${payment.note}` : ""}
                    </p>
                  </div>
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-zinc-400" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              </MaterialCard>
            </Link>
          );
        })}
      </div>

      <div className="mt-8 flex flex-wrap gap-3 text-sm">
        <a className="text-[#c6f000] underline-offset-4 hover:underline" href={FAUCETS.usdc} target="_blank" rel="noreferrer">
          Circle USDC faucet
        </a>
        <a className="text-[#c6f000] underline-offset-4 hover:underline" href={FAUCETS.eth} target="_blank" rel="noreferrer">
          Base Sepolia faucet
        </a>
      </div>
    </main>
  );
}
