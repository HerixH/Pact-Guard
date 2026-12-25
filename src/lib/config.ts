import { isAddress, type Address } from "viem";

export const BASE_SEPOLIA_USDC = "0x036CbD53842c5426634e7929541eC2318f3dCF7e" as Address;
export const PREVIOUS_ESCROW_ADDRESS = "0xC1E4fa43f9EBcFC187754EaF2F94BbD46397ea92" as Address;

export const FAUCETS = {
  eth: "https://portal.cdp.coinbase.com/products/faucet",
  usdc: "https://faucet.circle.com/",
} as const;

export function escrowAddress(): Address | undefined {
  const value = process.env.NEXT_PUBLIC_ESCROW_ADDRESS?.trim();
  if (!value || !isAddress(value)) return undefined;
  return value;
}

export function previousEscrowAddress(): Address | undefined {
  const current = escrowAddress()?.toLowerCase();
  const previous = PREVIOUS_ESCROW_ADDRESS.toLowerCase();
  if (!current || current === previous) return undefined;
  return PREVIOUS_ESCROW_ADDRESS;
}

export function knownEscrowAddresses(): Address[] {
  const current = escrowAddress();
  const previous = previousEscrowAddress();
  return [current, previous].filter((value): value is Address => Boolean(value));
}

export function isKnownEscrow(value: string | null | undefined): value is Address {
  if (!value || !isAddress(value)) return false;
  const key = value.toLowerCase();
  return knownEscrowAddresses().some((address) => address.toLowerCase() === key);
}

export function pactHref(pactId: string | number, escrow?: string | null) {
  const path = `/app/pacts/${pactId}`;
  if (!escrow || !isKnownEscrow(escrow)) return path;
  return `${path}?escrow=${escrow}`;
}

export function usdcAddress(): Address {
  const value = process.env.NEXT_PUBLIC_USDC_ADDRESS?.trim();
  if (value && isAddress(value)) return value;
  return BASE_SEPOLIA_USDC;
}

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;
