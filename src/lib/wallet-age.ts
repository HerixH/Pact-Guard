import type { Address } from "viem";
import { explorerRest, networkName } from "@/lib/network";

export type WalletAge = {
  firstSeenAt: string | null;
  label: string;
  detail: string;
};

export async function walletAgeFor(address: Address): Promise<WalletAge> {
  const network = networkName();
  try {
    const firstSeen = await firstSeenAt(address);
    if (!firstSeen) {
      return {
        firstSeenAt: null,
        label: "None yet",
        detail: `No public transaction on ${network} yet.`,
      };
    }
    const label = ageLabel(firstSeen);
    return {
      firstSeenAt: firstSeen.toISOString(),
      label,
      detail: `First seen on ${network} on ${seenDate(firstSeen)}. Age ${label}.`,
    };
  } catch {
    return {
      firstSeenAt: null,
      label: "Unread",
      detail: `The public ${network} list did not return this wallet's first transaction.`,
    };
  }
}

export function ageLabel(firstSeen: Date, now = new Date()): string {
  let years = now.getUTCFullYear() - firstSeen.getUTCFullYear();
  let months = now.getUTCMonth() - firstSeen.getUTCMonth();
  let days = now.getUTCDate() - firstSeen.getUTCDate();
  if (days < 0) {
    months -= 1;
    days += new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).getUTCDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years <= 0 && months <= 0) {
    if (days <= 0) return "Today";
    return days === 1 ? "1 day" : `${days} days`;
  }
  const parts: string[] = [];
  if (years > 0) parts.push(years === 1 ? "1 year" : `${years} years`);
  if (months > 0) parts.push(months === 1 ? "1 month" : `${months} months`);
  if (years === 0 && days > 0) parts.push(days === 1 ? "1 day" : `${days} days`);
  return parts.join(" ");
}

function seenDate(value: Date): string {
  return value.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

async function firstSeenAt(address: Address): Promise<Date | null> {
  const results = await Promise.allSettled([
    createdAt(address),
    firstTransactionAt(address),
    oldestListedAt(`/addresses/${address}/token-transfers`),
    oldestListedAt(`/addresses/${address}/internal-transactions`),
  ]);
  const stamps = results.flatMap((result) => (result.status === "fulfilled" && result.value ? [result.value] : []));
  if (stamps.length > 0) return new Date(Math.min(...stamps));
  if (results.some((result) => result.status === "rejected")) throw new Error("explorer");
  return null;
}

async function createdAt(address: Address): Promise<number | null> {
  const info = await explorerJson(`/addresses/${address}`);
  const hash = info.creation_transaction_hash;
  if (typeof hash !== "string" || !hash.startsWith("0x")) return null;
  const tx = await explorerJson(`/transactions/${hash}`);
  return stampOf(tx);
}

async function firstTransactionAt(address: Address): Promise<number | null> {
  const json = await explorerJson(`/addresses/${address}/transactions?sort=block_number&order=asc`);
  const items = Array.isArray(json.items) ? json.items : [];
  return items.length > 0 ? stampOf(items[0]) : null;
}

async function oldestListedAt(path: string): Promise<number | null> {
  let query = "";
  let oldest: number | null = null;
  for (let page = 0; page < 8; page += 1) {
    const json = await explorerJson(`${path}${query}`);
    const items = Array.isArray(json.items) ? json.items : [];
    if (items.length === 0) break;
    oldest = stampOf(items[items.length - 1]) ?? oldest;
    const next = nextQuery(json.next_page_params);
    if (!next) break;
    query = next;
  }
  return oldest;
}

function nextQuery(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const params = new URLSearchParams();
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (entry == null) continue;
    params.set(key, String(entry));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

function stampOf(value: unknown): number | null {
  if (!value || typeof value !== "object") return null;
  const stamp = (value as { timestamp?: unknown }).timestamp;
  if (typeof stamp !== "string") return null;
  const ms = Date.parse(stamp);
  return Number.isFinite(ms) ? ms : null;
}

async function explorerJson(path: string): Promise<Record<string, unknown>> {
  const url = `${explorerRest()}${path}`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if ((response.status === 429 || response.status >= 500) && attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      continue;
    }
    if (!response.ok) throw new Error("explorer");
    const json = (await response.json()) as unknown;
    if (!json || typeof json !== "object") throw new Error("explorer");
    return json as Record<string, unknown>;
  }
  throw new Error("explorer");
}
