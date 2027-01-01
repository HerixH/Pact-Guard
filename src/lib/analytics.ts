import { timingSafeEqual } from "node:crypto";
import { getAddress, isAddress } from "viem";

const DEFAULT_WALLETS = [
  "0x1883d5Ec5Ac5259E84F9345928AdD4b67e629DcE",
  "0xde25F46688C78B5f5dE21a7bB06F4EAeF2A13E7A",
];

export function analyticsWallets(): string[] {
  const configured = process.env.ANALYTICS_WALLETS?.split(",").map((item) => item.trim()).filter(Boolean) ?? [];
  const source = configured.length > 0 ? configured : DEFAULT_WALLETS;
  return source.filter((item) => isAddress(item)).map((item) => getAddress(item).toLowerCase());
}

export function isAnalyticsWallet(wallet: string): boolean {
  if (!isAddress(wallet)) return false;
  return analyticsWallets().includes(getAddress(wallet).toLowerCase());
}

export function analyticsToken(): string {
  return process.env.ANALYTICS_TOKEN?.trim() ?? "";
}

export function isAnalyticsToken(value: string): boolean {
  const expected = analyticsToken();
  const given = value.trim();
  if (!expected || !given) return false;
  const left = Buffer.from(given);
  const right = Buffer.from(expected);
  if (left.length !== right.length) {
    timingSafeEqual(right, right);
    return false;
  }
  return timingSafeEqual(left, right);
}

export function cleanPath(value: string): string {
  const path = value.trim().split("?")[0] || "/";
  if (!path.startsWith("/") || path.startsWith("//") || path.length > 180) return "/";
  return path;
}

export function cleanLabel(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, 80);
}

export function cleanVisitorId(value: string): string | null {
  const id = value.trim();
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(id)) return null;
  return id;
}
