"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { erc20Abi, getAddress, isAddress } from "viem";
import { useAccount, usePublicClient, useReadContract, useSwitchChain, useWriteContract } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { WalletLabel } from "@/components/wallet-label";
import { Button, Field, TextArea } from "@/components/ui";
import { BASE_DATA_SUFFIX } from "@/lib/attribution";
import { postJson } from "@/lib/client-api";
import { FAUCETS, usdcAddress } from "@/lib/config";
import { errorText } from "@/lib/errors";
import { isEmail, sameAddress } from "@/lib/format";
import { PAY_CHOOSER_EVENT } from "@/lib/pay-open";
import { payRequestPath, payRequestProblem, readPayRequest, readPayTo, requestRecipient, type PayRequest } from "@/lib/pay-request";
import { linkQr } from "@/lib/receipt-qr";
import { formatUsdc, parseUsdc } from "@/lib/usdc";

type Payment = {
  id: number;
  sender: string;
  recipient: string;
  amount: string;
  note: string;
  txHash: string;
  createdAt?: string;
  qr?: string;
};

type ReceiptFilter = "all" | "sent" | "received" | "archived";

type SheetRow = {
  line: number;
  input: string;
  recipient: string;
  name: string;
  amount: string;
  note: string;
  error: string;
};

type SheetReview = {
  rows: SheetRow[];
  total: string;
  ready: boolean;
};

type BulkResult = {
  line: number;
  recipient: string;
  name: string;
  amount: string;
  txHash: string;
};

const filters: { id: ReceiptFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "sent", label: "Sent" },
  { id: "received", label: "Received" },
  { id: "archived", label: "Archived" },
];

export default function PayPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
          <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Pay</h1>
          <p className="mt-4 text-sm text-zinc-400">Opening Pay.</p>
        </main>
      }
    >
      <PayScreen />
    </Suspense>
  );
}

function PayScreen() {
  const router = useRouter();
  const search = useSearchParams();
  const requestKey = search.toString();
  const { address, chainId } = useAccount();
  const publicClient = usePublicClient({ chainId: baseSepolia.id });
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const token = usdcAddress();
  const [recipient, setRecipient] = useState("");
  const [resolved, setResolved] = useState<{ address: string; name: string } | null>(null);
  const [resolveNotice, setResolveNotice] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ReceiptFilter>("all");
  const [receiptsOpen, setReceiptsOpen] = useState(true);
  const [archived, setArchived] = useState<string[]>([]);
  const [sheet, setSheet] = useState<SheetReview | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [bulkResults, setBulkResults] = useState<BulkResult[]>([]);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestTo, setRequestTo] = useState("");
  const [requestAmount, setRequestAmount] = useState("");
  const [requestNote, setRequestNote] = useState("");
  const [requestLink, setRequestLink] = useState("");
  const [requestCopied, setRequestCopied] = useState(false);
  const [requestNotice, setRequestNotice] = useState("");
  const [incoming, setIncoming] = useState<PayRequest | null>(null);
  const [payTo, setPayTo] = useState("");
  const [requestProblem, setRequestProblem] = useState("");
  const formRef = useRef<HTMLDivElement>(null);
  const balance = useReadContract({
    address: token,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });

  useEffect(() => {
    const showChooser = () => {
      setFormOpen(false);
      setRequestOpen(false);
      setBulkOpen(false);
    };
    window.addEventListener(PAY_CHOOSER_EVENT, showChooser);
    return () => window.removeEventListener(PAY_CHOOSER_EVENT, showChooser);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(requestKey);
    const request = readPayRequest(params);
    const recipientOnly = readPayTo(params);
    setIncoming(request);
    setPayTo(recipientOnly ?? "");
    setRequestProblem(payRequestProblem(params));
    if (request) {
      setRecipient(request.to);
      setAmount(request.amount);
      setNote(request.note);
      setFormOpen(false);
      setRequestOpen(false);
      return;
    }
    if (!recipientOnly) return;
    setRecipient(recipientOnly);
    setAmount("");
    setNote("");
    setFormOpen(true);
    setRequestOpen(false);
  }, [requestKey]);

  useEffect(() => {
    if (!address) return;
    setRequestTo((current) => current || address);
  }, [address]);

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
    const value = recipient.trim();
    const payable = requestRecipient(value);
    if (!payable) {
      setResolved(null);
      setResolveNotice(value ? "Enter a wallet, a .basetest.eth name, or a .base.eth name." : "");
      return;
    }
    let cancelled = false;
    setResolveNotice("Looking up that recipient.");
    const timer = window.setTimeout(() => {
      fetch(`/api/basename?name=${encodeURIComponent(payable)}`)
        .then(async (response) => {
          const data = (await response.json().catch(() => ({}))) as { address?: string; name?: string; error?: string };
          if (!response.ok) throw new Error(data.error || "Could not read that recipient.");
          if (!data.address || !isAddress(data.address)) throw new Error("That recipient did not resolve to a wallet.");
          if (cancelled) return;
          setResolved({ address: data.address, name: data.name?.trim() || "" });
          setResolveNotice("");
          fetch(`/api/profile?wallet=${data.address}`)
            .then((profileResponse) => (profileResponse.ok ? profileResponse.json() : null))
            .then((profile: { profile?: { email?: string } | null } | null) => {
              if (!cancelled) setRecipientEmail((current) => current || profile?.profile?.email || "");
            })
            .catch(() => undefined);
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          setResolved(null);
          setResolveNotice(errorText(error));
        });
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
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
  }, [address, notice, bulkResults]);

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

  const amountNotice = amountIssue(amount);
  const requestAmountNotice = amountIssue(requestAmount);
  const shortBalance =
    balance.data !== undefined && !amountNotice && amount.trim()
      ? balance.data < parseUsdc(amount)
      : false;
  const requestQr = requestLink ? linkQr(requestLink) : "";
  const wrongChain = Boolean(address) && chainId !== baseSepolia.id;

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

  function openPaymentForm() {
    setFormOpen(true);
    setRequestOpen(false);
    setBulkOpen(false);
    window.setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  async function ensureReady() {
    if (!address || !publicClient) throw new Error("Connect the paying wallet.");
    if (chainId !== baseSepolia.id) await switchChainAsync({ chainId: baseSepolia.id });
  }

  async function recordPayment(tx: `0x${string}`, paymentNote: string, fromEmail: string, toEmail: string) {
    try {
      await postJson("/api/pay", {
        txHash: tx,
        note: paymentNote,
        senderEmail: fromEmail,
        recipientEmail: toEmail,
      });
    } catch {
      // The transfer is already on Base Sepolia. The confirmation page reads that hash.
    }
  }

  async function send() {
    if (!address || !publicClient) return;
    setBusy(true);
    setNotice("");
    try {
      if (!resolved) throw new Error(resolveNotice || "Enter the recipient wallet or Basename.");
      if (sameAddress(resolved.address, address)) throw new Error("Choose a different recipient.");
      if (!isEmail(senderEmail.trim().toLowerCase()) || !isEmail(recipientEmail.trim().toLowerCase())) {
        throw new Error("Enter a valid email, or leave it blank.");
      }
      const value = parseUsdc(amount);
      if (balance.data !== undefined && balance.data < value) {
        throw new Error("This wallet does not have enough testnet USDC. Use the faucet below.");
      }
      await ensureReady();
      setNotice("Confirm the USDC transfer in your wallet.");
      const tx = await writeContractAsync({
        address: token,
        abi: erc20Abi,
        functionName: "transfer",
        args: [getAddress(resolved.address), value],
        dataSuffix: BASE_DATA_SUFFIX,
      });
      setNotice("Waiting for Base Sepolia.");
      await publicClient.waitForTransactionReceipt({ hash: tx });
      await recordPayment(tx, note.trim(), senderEmail.trim().toLowerCase(), recipientEmail.trim().toLowerCase());
      setRecipient("");
      setResolved(null);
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

  async function createRequest() {
    setRequestNotice("");
    setRequestLink("");
    setRequestCopied(false);
    try {
      const to = requestRecipient(requestTo);
      if (!to) throw new Error("Enter the wallet or Basename that should receive this payment.");
      const amount = requestAmount.trim();
      parseUsdc(amount);
      const note = requestNote.trim();
      if (note.length > 280) throw new Error("Keep the note to 280 characters.");
      const response = await fetch(`/api/basename?name=${encodeURIComponent(to)}`);
      const data = (await response.json().catch(() => ({}))) as { address?: string; error?: string };
      if (!response.ok || !data.address || !isAddress(data.address)) {
        throw new Error(data.error || "That recipient did not resolve to a wallet.");
      }
      const path = payRequestPath({ to: getAddress(data.address), amount, note });
      setRequestLink(`${window.location.origin}${path}`);
      setRequestNotice("Share this link. The payer opens Pay with the amount and note already filled.");
    } catch (error) {
      setRequestNotice(errorText(error));
    }
  }

  async function copyRequest() {
    if (!requestLink) return;
    try {
      await navigator.clipboard.writeText(requestLink);
      setRequestCopied(true);
      window.setTimeout(() => setRequestCopied(false), 1600);
    } catch {
      setRequestNotice("Copy the request link from the field above.");
    }
  }

  async function shareRequest() {
    if (!requestLink) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "PactGuard Pay request",
          text: requestNote.trim() || `${requestAmount.trim()} USDC`,
          url: requestLink,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copyRequest();
  }

  async function readSheet(file: File | undefined) {
    if (!file) return;
    setSheetBusy(true);
    setNotice("");
    setBulkResults([]);
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/pay/sheet", { method: "POST", body: form });
      const data = (await response.json().catch(() => ({}))) as SheetReview & { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not read that sheet.");
      setSheet(data);
    } catch (error) {
      setSheet(null);
      setNotice(errorText(error));
    } finally {
      setSheetBusy(false);
    }
  }

  async function sendBulk() {
    if (!address || !publicClient || !sheet?.ready) return;
    setBusy(true);
    setNotice("");
    setBulkResults([]);
    const sent: BulkResult[] = [];
    try {
      if (sheet.total === "0") throw new Error("That sheet has no payable amount.");
      const total = parseUsdc(sheet.total);
      if (balance.data !== undefined && balance.data < total) {
        throw new Error("This wallet does not have enough testnet USDC for the sheet total.");
      }
      if (sheet.rows.some((row) => sameAddress(row.recipient, address))) {
        throw new Error("A row pays this same wallet. Remove that row and upload the sheet again.");
      }
      await ensureReady();
      for (const row of sheet.rows) {
        setNotice(`Confirm payment ${row.line - 1} of ${sheet.rows.length} in your wallet.`);
        const tx = await writeContractAsync({
          address: token,
          abi: erc20Abi,
          functionName: "transfer",
          args: [getAddress(row.recipient), parseUsdc(row.amount)],
          dataSuffix: BASE_DATA_SUFFIX,
        });
        setNotice(`Waiting for payment ${row.line - 1} of ${sheet.rows.length} on Base Sepolia.`);
        await publicClient.waitForTransactionReceipt({ hash: tx });
        await recordPayment(tx, row.note, senderEmail.trim().toLowerCase(), "");
        sent.push({ line: row.line, recipient: row.recipient, name: row.name, amount: row.amount, txHash: tx });
        setBulkResults([...sent]);
      }
      setNotice(`Sent ${sent.length} payment${sent.length === 1 ? "" : "s"}. Each one has its own receipt.`);
      setSheet(null);
    } catch (error) {
      setBulkResults(sent);
      setNotice(sent.length > 0 ? `${errorText(error)} ${sent.length} payment${sent.length === 1 ? "" : "s"} already confirmed.` : errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5">
      <h1 className="font-display text-[clamp(2.5rem,10vw,4.5rem)] uppercase leading-none text-white">Pay</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        Send testnet USDC from your wallet, or share a request link. The payer opens Pay with the amount and note already filled. This is a direct payment, not escrow. PactGuard does not hold the funds.
      </p>
      <div className="mt-6">
        <Link href="/" className="inline-flex items-center justify-center rounded-2xl border border-white/15 px-4 py-3 text-sm font-semibold text-white">
          Return home
        </Link>
      </div>

      {incoming ? (
        <MaterialCard highlight className="mt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Payment request</p>
          <p className="mt-2 text-2xl font-semibold text-white">{incoming.amount} USDC</p>
          <p className="mt-2 break-all text-sm leading-6 text-zinc-300">
            Pay {isAddress(incoming.to) ? <WalletLabel address={incoming.to} /> : incoming.to}
          </p>
          {incoming.note ? <p className="mt-2 text-sm leading-6 text-zinc-300">{incoming.note}</p> : null}
          <p className="mt-3 text-sm leading-6 text-zinc-400">
            {address
              ? "Pay opens the payment form with this amount, note, and recipient. Authorize the transfer in your wallet."
              : "Connect the paying wallet, then tap Pay to open the form and authorize."}
          </p>
          <div className="mt-4">
            <Button className="w-full sm:w-fit" onClick={openPaymentForm}>
              Pay {incoming.amount} USDC
            </Button>
          </div>
        </MaterialCard>
      ) : null}
      {payTo ? (
        <MaterialCard highlight className="mt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Pay this wallet</p>
          <p className="mt-2 break-all text-sm leading-6 text-zinc-300">
            {isAddress(payTo) ? <WalletLabel address={payTo} /> : payTo}
          </p>
          <p className="mt-3 text-sm leading-6 text-zinc-400">
            {address
              ? "The recipient is filled. Enter the USDC amount and send. The funds go straight to this Base wallet."
              : "Connect the paying wallet, then enter the USDC amount. The funds go straight to this Base wallet."}
          </p>
        </MaterialCard>
      ) : null}
      {requestProblem ? <p className="mt-4 text-sm leading-6 text-zinc-300">{requestProblem}</p> : null}

      {!address ? (
        <MaterialCard className="mt-8">
          <p className="text-lg font-semibold text-white">Connect the paying wallet</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            {incoming || payTo ? "The wallet you connect pays this request." : "The wallet you connect sends the USDC."}
          </p>
          <div className="mt-6">
            <WalletButton className="w-full" label="Connect wallet" />
          </div>
        </MaterialCard>
      ) : null}

      {wrongChain ? (
        <MaterialCard className="mt-4">
          <p className="text-lg font-semibold text-white">Switch to Base Sepolia</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">This wallet is on another network. Pay sends testnet USDC on Base Sepolia.</p>
          <div className="mt-6">
            <Button className="w-full" onClick={() => void switchChainAsync({ chainId: baseSepolia.id })}>
              Switch to Base Sepolia
            </Button>
          </div>
        </MaterialCard>
      ) : null}

      {address || incoming || payTo ? (
        <>
          {formOpen ? (
            <div ref={formRef}>
            <MaterialCard highlight className="mt-8">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold text-white">Send USDC</p>
                  <p className="mt-2 text-sm text-zinc-400">
                    {address ? (
                      <>
                        <WalletLabel address={address} /> · {balance.data !== undefined ? `${formatUsdc(balance.data)} USDC` : "Reading USDC balance"} · Base Sepolia
                      </>
                    ) : (
                      "Connect the paying wallet to send this request."
                    )}
                  </p>
                </div>
                <CardClose onClose={() => setFormOpen(false)} />
              </div>
              <div className="mt-4 grid gap-4">
                <Field
                  label="Recipient"
                  value={recipient}
                  placeholder="0x… or name.base.eth"
                  hint="A wallet in any letter case is accepted. A Basename is looked up, then the screen shows the name and the wallet together."
                  onChange={(event) => setRecipient(event.target.value.trim())}
                />
                {resolved ? (
                  <p className="text-sm leading-6 text-zinc-300">
                    {resolved.name ? `${resolved.name} · ` : ""}
                    {resolved.address}
                    {resolved.name?.endsWith(".base.eth") ? " · read on Base, paid on Base Sepolia" : ""}
                  </p>
                ) : resolveNotice ? (
                  <p className="text-sm leading-6 text-zinc-400">{resolveNotice}</p>
                ) : null}
                <Field label="Your email" value={senderEmail} type="email" placeholder="you@example.com" hint="You are emailed when the payment confirms. Leave blank to use the saved profile email." onChange={(event) => setSenderEmail(event.target.value)} />
                <Field label="Recipient email" value={recipientEmail} type="email" placeholder="them@example.com" hint="They are emailed the same receipt. Leave blank if you do not have it." onChange={(event) => setRecipientEmail(event.target.value)} />
                <Field label="Amount in USDC" value={amount} inputMode="decimal" placeholder="25" onChange={(event) => setAmount(event.target.value)} />
                {amountNotice ? <p className="text-sm leading-6 text-zinc-400">{amountNotice}</p> : null}
                {shortBalance ? <p className="text-sm leading-6 text-zinc-400">This wallet does not have enough testnet USDC. Use the faucet below.</p> : null}
                <TextArea label="Note" value={note} maxLength={280} placeholder="What this payment is for." onChange={(event) => setNote(event.target.value)} />
                <p className="text-xs text-zinc-500">{note.trim().length}/280</p>
                <div>
                  <Button className="w-fit px-4 py-2 max-sm:w-fit" disabled={busy || !resolved || !address || Boolean(amountNotice) || !amount.trim() || shortBalance} onClick={send}>
                    {busy ? "Waiting for wallet…" : address ? "Send USDC" : "Connect a wallet to send"}
                  </Button>
                </div>
              </div>
            </MaterialCard>
            </div>
          ) : (
            <CardOpen home={false} label="Open payment" onOpen={openPaymentForm} />
          )}
        </>
      ) : null}

      {requestOpen ? (
        <MaterialCard className="mt-8">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-lg font-semibold text-white">Request payment</p>
              <p className="mt-2 text-sm leading-6 text-zinc-400">
                Create a link for an amount and a note. The other person opens it and pays from their own wallet.
              </p>
            </div>
            <CardClose onClose={() => setRequestOpen(false)} />
          </div>
          <div className="mt-4 grid gap-4">
            <Field
              label="Receive to"
              value={requestTo}
              placeholder="0x… or name.base.eth"
              hint="This wallet receives the USDC. A connected wallet fills this in."
              onChange={(event) => setRequestTo(event.target.value.trim())}
            />
            <Field label="Amount in USDC" value={requestAmount} inputMode="decimal" placeholder="25" onChange={(event) => setRequestAmount(event.target.value)} />
            {requestAmountNotice ? <p className="text-sm leading-6 text-zinc-400">{requestAmountNotice}</p> : null}
            <TextArea label="Note" value={requestNote} maxLength={280} placeholder="What this payment is for." onChange={(event) => setRequestNote(event.target.value)} />
            <p className="text-xs text-zinc-500">{requestNote.trim().length}/280</p>
            <div>
              <Button className="w-fit px-4 py-2 max-sm:w-fit" onClick={() => void createRequest()}>
                Create request link
              </Button>
            </div>
            {requestLink ? (
              <div className="grid gap-3">
                <div className="flex items-start gap-4">
                  <img src={requestQr} alt="Payment request QR code" width={112} height={112} className="h-28 w-28 shrink-0 rounded-lg bg-white p-1" />
                  <p className="text-sm leading-6 text-zinc-400">Scan this code, or copy the link. The payer opens Pay with this amount and note already filled.</p>
                </div>
                <Field label="Request link" value={requestLink} readOnly onChange={() => undefined} />
                <div className="flex flex-wrap gap-2">
                  <Button className="w-fit px-4 py-2 max-sm:w-fit" variant="ghost" onClick={() => void copyRequest()}>
                    {requestCopied ? "Link copied" : "Copy request link"}
                  </Button>
                  <Button className="w-fit px-4 py-2 max-sm:w-fit" variant="ghost" onClick={() => void shareRequest()}>
                    Share request link
                  </Button>
                </div>
              </div>
            ) : null}
            {requestNotice ? <p className="text-sm leading-6 text-zinc-300">{requestNotice}</p> : null}
          </div>
        </MaterialCard>
      ) : (
        <CardOpen home={false} label="Open payment request" onOpen={() => setRequestOpen(true)} />
      )}

      {address && bulkOpen ? (
        <MaterialCard className="mt-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-lg font-semibold text-white">Bulk pay</p>
              <p className="mt-2 text-sm leading-6 text-zinc-400">
                Upload a CSV or Excel sheet. The first row needs recipient and amount. A note column is optional. Export a Google Sheet as CSV, then upload it.
              </p>
            </div>
            <CardClose onClose={() => setBulkOpen(false)} />
          </div>
          <div className="mt-4 grid gap-4">
            <label className="block">
              <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">Sheet</span>
              <input
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-white file:mr-3 file:rounded-lg file:border-0 file:bg-[#c6f000] file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-black"
                disabled={busy || sheetBusy}
                onChange={(event) => {
                  void readSheet(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
            <a className="text-sm text-[#c6f000] underline-offset-4 hover:underline" href="/pay-template.csv">
              Download a CSV template
            </a>
            {sheetBusy ? <p className="text-sm text-zinc-400">Reading the sheet.</p> : null}
            {sheet ? (
              <div className="grid gap-3">
                <p className="text-sm text-zinc-300">
                  {sheet.rows.length} row{sheet.rows.length === 1 ? "" : "s"} · {sheet.total} USDC
                  {sheet.ready ? "" : " · fix the marked rows before sending"}
                </p>
                <div className="grid gap-2">
                  {sheet.rows.map((row) => (
                    <div key={row.line} className="rounded-2xl border border-white/10 bg-black/30 px-3 py-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">Row {row.line}</p>
                      <p className="mt-1 text-sm font-semibold text-white">
                        {row.name || row.input || "Missing recipient"} · {row.amount || "—"} USDC
                      </p>
                      {row.recipient ? <p className="mt-1 break-all font-mono text-xs text-zinc-400">{row.recipient}</p> : null}
                      {row.name.endsWith(".base.eth") ? <p className="mt-1 text-xs text-zinc-400">Read on Base, paid on Base Sepolia.</p> : null}
                      {row.note ? <p className="mt-1 text-xs text-zinc-400">{row.note}</p> : null}
                      {row.error ? <p className="mt-1 text-xs text-orange-200">{row.error}</p> : null}
                    </div>
                  ))}
                </div>
                <div>
                  <Button className="w-fit px-4 py-2 max-sm:w-fit" disabled={busy || !sheet.ready} onClick={sendBulk}>
                    {busy ? "Waiting for wallet…" : "Send these payments"}
                  </Button>
                </div>
              </div>
            ) : null}
            {bulkResults.length > 0 ? (
              <div className="grid gap-2">
                {bulkResults.map((item) => (
                  <Link key={item.txHash} href={`/tx/${item.txHash}`} className="text-sm text-[#c6f000] underline-offset-4 hover:underline">
                    Row {item.line} · {item.name || item.recipient} · {item.amount} USDC
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </MaterialCard>
      ) : address ? (
        <CardOpen home={false} label="Open bulk pay" onOpen={() => setBulkOpen(true)} />
      ) : null}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-300">{notice}</p> : null}

      {address ? (
        <div className="mt-8">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 text-left"
            aria-expanded={receiptsOpen}
            onClick={() => setReceiptsOpen((value) => !value)}
          >
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Receipts</span>
            <span className="shrink-0 text-xs font-semibold uppercase tracking-[0.14em] text-[#c6f000]">
              {receiptsOpen ? "Fold" : "Open"}
            </span>
          </button>
          {receiptsOpen ? (
            <>
              <div className="mt-4">
                <Field
                  label="Search receipts"
                  value={query}
                  placeholder="Note, hash, or wallet"
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setReceiptsOpen(true);
                  }}
                />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {filters.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setFilter(item.id);
                      setReceiptsOpen(true);
                    }}
                    className={`inline-flex w-full items-center justify-center rounded-xl px-2 py-2 text-xs font-semibold ${filter === item.id ? "bg-[#c6f000] text-black" : "border border-white/15 bg-white/5 text-white"}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      <div className="mt-4 grid gap-2">
        {address && receiptsOpen && visible.length === 0 ? (
          <p className="text-sm text-zinc-400">{payments.length === 0 ? "Receipts show here after a payment confirms." : "No receipts match this search or filter."}</p>
        ) : null}
        {address && receiptsOpen ? visible.map((payment) => {
          const outgoing = sameAddress(payment.sender, address);
          const when = receiptDate(payment.createdAt);
          return (
            <Link key={payment.id} href={`/tx/${payment.txHash}`} className="block rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#c6f000]">
              <MaterialCard compact className="transition hover:border-[#c6f000]/50">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                      {outgoing ? "Sent" : "Received"}
                      {when ? ` · ${when}` : ""}
                    </p>
                    <p className="mt-0.5 text-base font-semibold text-[#c6f000]">{formatUsdc(BigInt(payment.amount))} USDC</p>
                    <p className="truncate text-xs text-zinc-400">
                      {outgoing ? "To " : "From "}
                      <WalletLabel address={outgoing ? payment.recipient : payment.sender} />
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
        }) : null}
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

function amountIssue(value: string): string {
  if (!value.trim()) return "";
  try {
    parseUsdc(value);
    return "";
  } catch (error) {
    return errorText(error);
  }
}

function receiptDate(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
