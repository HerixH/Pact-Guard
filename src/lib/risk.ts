import { decodeEventLog, erc20Abi, getAddress, isAddress, isHash, type Address, type Hash } from "viem";
import { pactEscrowAbi } from "@/lib/abi";
import { serverClient } from "@/lib/chain";
import { ZERO_ADDRESS } from "@/lib/config";
import { serverEscrowAddresses, serverUsdcAddress } from "@/lib/config-server";
import { shortAddress } from "@/lib/format";
import { asChainPact } from "@/lib/pact-view";
import { formatUsdc } from "@/lib/usdc";
import { exaConfigured, searchPublic } from "@/lib/exa";
import { walletAgeFor, type WalletAge } from "@/lib/wallet-age";

const EXPLORER = "https://base-sepolia.blockscout.com/api/v2";
const ZERO = ZERO_ADDRESS.toLowerCase();

export type RiskLevel = "low" | "watch" | "high";

export type RiskFinding = {
  level: RiskLevel;
  title: string;
  detail: string;
};

export type RiskTrace = {
  hash: string;
  url: string;
  label: string;
};

export type RiskReport = {
  subject: string;
  kind: "wallet" | "transaction";
  level: RiskLevel;
  summary: string;
  findings: RiskFinding[];
  traces?: RiskTrace[];
  age?: WalletAge;
};

function basescanTx(hash: string): string {
  return `https://sepolia.basescan.org/tx/${hash}`;
}

function basescanAddress(address: string): string {
  return `https://sepolia.basescan.org/address/${address}`;
}

function within<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timed out")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function overall(findings: RiskFinding[]): RiskLevel {
  if (findings.some((finding) => finding.level === "high")) return "high";
  if (findings.some((finding) => finding.level === "watch")) return "watch";
  return "low";
}

function summarize(kind: RiskReport["kind"], level: RiskLevel): string {
  if (kind === "transaction" && level === "high") return "This transaction did not complete cleanly. Read the findings before you treat it as payment.";
  if (kind === "transaction" && level === "watch") return "This transaction is on Base Sepolia. Confirm the counterparty before you rely on it.";
  if (kind === "transaction") return "This transaction succeeded and matches a USDC or PactGuard escrow movement.";
  if (level === "high") return "This wallet has a signal worth stopping for. PactGuard does not block the wallet.";
  if (level === "watch") return "This wallet has a short or unusual public history. Confirm who it is before you pay it.";
  return "Public history on Base Sepolia does not show a dispute or a failed payment for this wallet.";
}

async function walletFindings(
  address: Address,
  who: "wallet" | "sender" = "wallet",
): Promise<{ findings: RiskFinding[]; traces: RiskTrace[]; age: WalletAge }> {
  const client = serverClient();
  const findings: RiskFinding[] = [];
  const outsidePromise = outsideFindings(address);
  const agePromise = walletAgeFor(address);
  try {
    const [code, nonce, balance] = await within(
      Promise.all([
        client.getCode({ address }),
        client.getTransactionCount({ address }),
        client.readContract({
          address: serverUsdcAddress(),
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [address],
        }),
      ]),
      5_000,
    );
    if (code && code !== "0x") {
      findings.push({
        level: "watch",
        title: "Contract wallet",
        detail: "This address has contract code. Confirm it is the wallet you mean to pay.",
      });
    }
    if (nonce === 0) {
      findings.push({
        level: "watch",
        title: "No sent transactions",
        detail: "This wallet has not sent a transaction on Base Sepolia.",
      });
    } else if (nonce < 3) {
      findings.push({
        level: "watch",
        title: "Short history",
        detail: `This wallet has sent ${nonce.toString()} transaction${nonce === 1 ? "" : "s"} on Base Sepolia.`,
      });
    } else {
      findings.push({
        level: "low",
        title: "Wallet activity",
        detail: `This wallet has sent ${nonce.toString()} transactions on Base Sepolia.`,
      });
    }
    findings.push({
      level: "low",
      title: "Testnet USDC",
      detail: `The address holds ${formatUsdc(balance)} USDC on Base Sepolia.`,
    });
  } catch {
    findings.push({
      level: "watch",
      title: "Base Sepolia slow",
      detail: "The network did not answer in time for this address. The Basescan hashes below are still readable. Scan again in a moment.",
    });
  }

  try {
    const escrows = serverEscrowAddresses();
    let disputes = 0;
    let pactCount = 0;
    for (const escrow of escrows) {
      const ids = await within(
        client.readContract({
          address: escrow,
          abi: pactEscrowAbi,
          functionName: "getPartyPacts",
          args: [address],
        }),
        5_000,
      );
      pactCount += ids.length;
      for (const id of ids.slice(0, 40)) {
        const result = await client.readContract({
          address: escrow,
          abi: pactEscrowAbi,
          functionName: "getPact",
          args: [id],
        });
        disputes += asChainPact(result).statuses.filter((status) => Number(status) === 5).length;
      }
    }
    if (disputes > 0) {
      findings.push({
        level: "high",
        title: "Disputed milestone",
        detail: `${disputes.toString()} milestone${disputes === 1 ? "" : "s"} on this wallet's pacts are frozen.`,
      });
    } else if (pactCount > 0) {
      findings.push({
        level: "low",
        title: "Pact history",
        detail: `This wallet is a party on ${pactCount.toString()} pact${pactCount === 1 ? "" : "s"}, with no disputed milestone in that set.`,
      });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("Escrow contract is not configured")) {
      findings.push({
        level: "low",
        title: "Pact history unread",
        detail: "The escrow contract did not return this wallet's pacts.",
      });
    }
  }

  const outside = await outsidePromise;
  const movements = outside.sent + outside.received;
  if (movements > 0) {
    const history = findings.findIndex((finding) => finding.title === "Short history" || finding.title === "No sent transactions" || finding.title === "Wallet activity");
    const accurate = {
      level: "low" as const,
      title: "USDC history",
      detail: `This wallet has ${movements.toString()} USDC movements on Base Sepolia: ${outside.sent.toString()} sent and ${outside.received.toString()} received.`,
    };
    if (history >= 0) findings[history] = accurate;
    else findings.push(accurate);
  }
  findings.push(...outside.findings);
  const age = await agePromise;
  findings.unshift({
    level: "low",
    title: who === "sender" ? "Sender wallet age" : "Wallet age",
    detail: age.detail,
  });
  return { findings, traces: outside.traces, age };
}

async function outsideFindings(address: Address): Promise<{ findings: RiskFinding[]; traces: RiskTrace[]; sent: number; received: number }> {
  const wallet = address.toLowerCase();
  let escrows: string[] = [];
  try {
    escrows = serverEscrowAddresses().map((address) => address.toLowerCase());
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("Escrow contract is not configured")) throw error;
  }
  const usdc = serverUsdcAddress().toLowerCase();

  try {
    const [transactions, transfers] = await Promise.all([
      explorerItems(`/addresses/${address}/transactions`),
      explorerItems(`/addresses/${address}/token-transfers?type=ERC-20`),
    ]);
    const findings: RiskFinding[] = [];
    const outside = transactions.filter((item) => !escrows.includes(party(item.to)));
    const reverted = transactions.filter((item) => item.status === "error").length;
    const moves = transfers
      .map((item) => ({
        token: tokenOf(item.token),
        from: party(item.from),
        to: party(item.to),
        value: amountOf(item.total),
        hash: txHashOf(item),
      }))
      .filter((item) => item.token === usdc && item.value > 0n)
      .filter((item) => escrows.length === 0 || (!escrows.includes(item.from) && !escrows.includes(item.to)));
    const sent = moves.filter((item) => item.from === wallet && item.to !== wallet).length;
    const received = moves.filter((item) => item.to === wallet && item.from !== wallet).length;
    if (transactions.length === 0 && moves.length === 0) {
      findings.push({
        level: "low",
        title: "No listed transactions",
        detail: "The public Base Sepolia list has no recent transactions for this wallet.",
      });
    } else if (transactions.length > 0 && escrows.length === 0) {
      findings.push({
        level: reverted > 0 ? "watch" : "low",
        title: "Activity outside PactGuard",
        detail: `The latest ${transactions.length.toString()} public transactions are not matched to a PactGuard escrow, because escrow is not configured.`,
      });
    } else if (transactions.length > 0 && outside.length === 0) {
      findings.push({
        level: "low",
        title: "Escrow activity",
        detail: `The latest ${transactions.length.toString()} public transactions call the PactGuard escrow.`,
      });
    } else if (transactions.length > 0) {
      findings.push({
        level: reverted > 0 ? "watch" : "low",
        title: "Activity outside PactGuard",
        detail: `${outside.length.toString()} of the latest ${transactions.length.toString()} public transactions do not call the PactGuard escrow.`,
      });
    }
    if (reverted > 0) {
      findings.push({
        level: "watch",
        title: "Reverted transactions",
        detail: `${reverted.toString()} of the latest ${transactions.length.toString()} transactions reverted on Base Sepolia.`,
      });
    }

    const sample = [...moves].sort((left, right) => (left.value > right.value ? -1 : 1)).slice(0, 3);
    if (sample.length > 0) {
      const parties = new Set(moves.flatMap((item) => [item.from, item.to]).filter((item) => item && item !== wallet && item !== ZERO));
      const lines = sample.map((item) => {
        if (item.from === wallet && item.to === wallet) return `${formatUsdc(item.value)} USDC sent back to the same wallet`;
        if (item.from === wallet) return `${formatUsdc(item.value)} USDC sent to ${label(item.to)}`;
        if (item.to === wallet) return `${formatUsdc(item.value)} USDC received from ${label(item.from)}`;
        return `${formatUsdc(item.value)} USDC moved`;
      });
      const self = moves.some((item) => item.from === wallet && item.to === wallet);
      findings.push({
        level: self || parties.size >= 5 ? "watch" : "low",
        title: "USDC outside PactGuard",
        detail: `${sent.toString()} sent and ${received.toString()} received. ${lines.join(". ")}. This activity does not involve the PactGuard escrow.`,
      });
    }
    const traces = traceList(transactions, escrows);
    for (const move of sample) {
      if (!move.hash || traces.some((trace) => trace.hash === move.hash)) continue;
      if (traces.length >= 8) break;
      traces.push({ hash: move.hash, url: basescanTx(move.hash), label: "USDC transfer" });
    }
    return { findings, traces, sent, received };
  } catch {
    return {
      findings: [
        {
          level: "low",
          title: "Outside activity unread",
          detail: "The public Base Sepolia transaction list did not respond. The PactGuard reading above still stands.",
        },
      ],
      traces: [],
      sent: 0,
      received: 0,
    };
  }
}

function traceList(transactions: Record<string, unknown>[], escrows: string[]): RiskTrace[] {
  const traces: RiskTrace[] = [];
  for (const item of transactions) {
    if (traces.length >= 8) break;
    const hash = txHashOf(item);
    if (!hash || traces.some((trace) => trace.hash === hash)) continue;
    traces.push({ hash, url: basescanTx(hash), label: traceLabel(item, escrows) });
  }
  return traces;
}

function traceLabel(item: Record<string, unknown>, escrows: string[]): string {
  if (item.status === "error") return "Reverted";
  if (escrows.includes(party(item.to))) return "PactGuard escrow";
  return typeof item.method === "string" && item.method.trim() ? item.method.trim() : "Transaction";
}

function txHashOf(item: Record<string, unknown>): string {
  const value = item.hash ?? item.transaction_hash;
  return typeof value === "string" && isHash(value) ? value.toLowerCase() : "";
}

async function explorerItems(path: string): Promise<Record<string, unknown>[]> {
  const response = await fetch(`${EXPLORER}${path}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("explorer");
  const json = (await response.json()) as { items?: unknown };
  if (!Array.isArray(json.items)) return [];
  return json.items.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object").slice(0, 50);
}

function party(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const hash = (value as { hash?: unknown }).hash;
  return typeof hash === "string" ? hash.toLowerCase() : "";
}

function tokenOf(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const token = value as { address_hash?: unknown; address?: unknown };
  const hash = typeof token.address_hash === "string" ? token.address_hash : token.address;
  return typeof hash === "string" ? hash.toLowerCase() : "";
}

function amountOf(value: unknown): bigint {
  if (!value || typeof value !== "object") return 0n;
  const amount = (value as { value?: unknown }).value;
  return typeof amount === "string" && /^\d+$/.test(amount) ? BigInt(amount) : 0n;
}

function label(address: string): string {
  return address === ZERO ? "a mint" : shortAddress(address);
}

async function webFindings(address: Address): Promise<RiskFinding[]> {
  if (!exaConfigured()) return [];
  const web = await searchPublic(`${address} wallet scam OR fraud OR phishing OR exploit`);
  if (!web.excerpt && web.sources.length === 0) {
    return [
      {
        level: "low",
        title: "Public web",
        detail: "Exa found no public pages that name this wallet.",
      },
    ];
  }
  const flagged = /scam|fraud|phish|stolen|exploit|drain/i.test(web.excerpt);
  const titles = web.sources.slice(0, 3).map((source) => source.title).join("; ");
  return [
    {
      level: flagged ? "watch" : "low",
      title: "Public web",
      detail: flagged
        ? `Public pages mention this wallet together with a risk term. ${titles}. This reading is advisory.`
        : `Public pages that name this wallet: ${titles || "a matching page"}.`,
    },
  ];
}

export async function analyzeRisk(subject: string): Promise<RiskReport> {
  const value = subject.trim();
  try {
    if (isAddress(value)) {
      const address = getAddress(value);
      const reading = await walletFindings(address);
      const web = await webFindings(address);
      const findings = [...reading.findings, ...web];
      const level = overall(findings);
      return {
        subject: address.toLowerCase(),
        kind: "wallet",
        level,
        summary: summarize("wallet", level),
        findings,
        traces: [{ hash: address.toLowerCase(), url: basescanAddress(address), label: "Wallet on Basescan" }, ...reading.traces],
        age: reading.age,
      };
    }
    if (!isHash(value)) throw new Error("Enter a wallet address or a transaction hash.");
    return analyzeTransaction(value);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Enter a wallet")) throw error;
    if (/not found|could not be found|TransactionReceiptNotFound/i.test(message)) {
      throw new Error("That transaction is not on Base Sepolia yet.");
    }
    if (message.includes("Could not reach") || message.includes("HTTP request failed") || /timed out|took too long/i.test(message)) {
      throw new Error("Base Sepolia did not answer in time. Scan again in a moment.");
    }
    throw error;
  }
}

async function analyzeTransaction(hash: Hash): Promise<RiskReport> {
  const client = serverClient();
  const receipt = await within(client.getTransactionReceipt({ hash }), 6_000);
  const findings: RiskFinding[] = [];
  if (receipt.status !== "success") {
    findings.push({
      level: "high",
      title: "Transaction failed",
      detail: "Base Sepolia reverted this transaction. No payment from it should be treated as received.",
    });
  }

  const token = serverUsdcAddress().toLowerCase();
  let usdcMoves = 0;
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== token) continue;
    try {
      const decoded = decodeEventLog({ abi: erc20Abi, data: log.data, topics: log.topics });
      if (decoded.eventName !== "Transfer") continue;
      usdcMoves += 1;
      const from = getAddress(decoded.args.from);
      const to = getAddress(decoded.args.to);
      if (from.toLowerCase() === to.toLowerCase()) {
        findings.push({
          level: "watch",
          title: "Self transfer",
          detail: `${formatUsdc(decoded.args.value)} USDC moved from ${shortAddress(from)} back to the same address.`,
        });
      } else if (decoded.args.value === 0n) {
        findings.push({
          level: "watch",
          title: "Zero USDC transfer",
          detail: `${shortAddress(from)} transferred 0 USDC to ${shortAddress(to)}.`,
        });
      } else if (receipt.status === "success") {
        findings.push({
          level: "low",
          title: "USDC transfer",
          detail: `${formatUsdc(decoded.args.value)} USDC moved from ${shortAddress(from)} to ${shortAddress(to)}.`,
        });
      }
    } catch {
      continue;
    }
  }

  let escrowMoves = 0;
  try {
    const escrows = serverEscrowAddresses().map((address) => address.toLowerCase());
    for (const log of receipt.logs) {
      if (!escrows.includes(log.address.toLowerCase())) continue;
      try {
        const decoded = decodeEventLog({ abi: pactEscrowAbi, data: log.data, topics: log.topics });
        escrowMoves += 1;
        findings.push({
          level: receipt.status === "success" ? "low" : "high",
          title: "PactGuard escrow",
          detail: `The escrow contract logged ${decoded.eventName}.`,
        });
      } catch {
        continue;
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("Escrow contract is not configured")) throw error;
  }

  if (usdcMoves === 0 && escrowMoves === 0 && receipt.status === "success") {
    findings.push({
      level: "watch",
      title: "No USDC movement",
      detail: "This transaction succeeded, and it did not transfer testnet USDC or call the configured escrow.",
    });
  }

  const sender = await walletFindings(receipt.from, "sender");
  findings.push(...sender.findings, ...(await webFindings(receipt.from)));
  const level = overall(findings);
  const subject = hash.toLowerCase();
  const traces = [
    { hash: subject, url: basescanTx(subject), label: "This transaction" },
    { hash: receipt.from.toLowerCase(), url: basescanAddress(receipt.from), label: "Sender on Basescan" },
    ...sender.traces,
  ].filter((trace, index, all) => all.findIndex((item) => item.hash === trace.hash) === index);
  return {
    subject,
    kind: "transaction",
    level,
    summary: summarize("transaction", level),
    findings,
    traces: traces.slice(0, 10),
    age: sender.age,
  };
}
