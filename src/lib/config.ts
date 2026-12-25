import { isAddress, type Address } from "viem";

export const BASE_SEPOLIA_USDC = "0x036CbD53842c5426634e7929541eC2318f3dCF7e" as Address;
export const CURRENT_ESCROW_WITH_CLOCKS = "0xB684B1218D471FA16FfD81263D47b243D36cdeF4" as Address;
export const PREVIOUS_ESCROW_ADDRESS = "0xC1E4fa43f9EBcFC187754EaF2F94BbD46397ea92" as Address;
export const LEGACY_ESCROW_ADDRESSES = [CURRENT_ESCROW_WITH_CLOCKS, PREVIOUS_ESCROW_ADDRESS] as const;

export const FAUCETS = {
  eth: "https://portal.cdp.coinbase.com/products/faucet",
  usdc: "https://faucet.circle.com/",
} as const;

export function escrowAddress(): Address | undefined {
  const value = process.env.NEXT_PUBLIC_ESCROW_ADDRESS?.trim();
  if (!value || !isAddress(value)) return undefined;
  return value;
}

export function previousEscrowAddresses(): Address[] {
  const current = escrowAddress()?.toLowerCase();
  return LEGACY_ESCROW_ADDRESSES.filter((address) => address.toLowerCase() !== current);
}

export function previousEscrowAddress(): Address | undefined {
  return previousEscrowAddresses()[0];
}

export function knownEscrowAddresses(): Address[] {
  const current = escrowAddress();
  const previous = previousEscrowAddresses();
  return [current, ...previous].filter((value): value is Address => Boolean(value));
}

export function isKnownEscrow(value: string | null | undefined): value is Address {
  if (!value || !isAddress(value)) return false;
  const key = value.toLowerCase();
  return knownEscrowAddresses().some((address) => address.toLowerCase() === key);
}

export function isUnenforceableEscrow(value: string | null | undefined) {
  return Boolean(value && value.toLowerCase() === PREVIOUS_ESCROW_ADDRESS.toLowerCase());
}

export function escrowCanResubmit(value: string | null | undefined) {
  const current = escrowAddress()?.toLowerCase();
  if (!current || !value || value.toLowerCase() !== current) return false;
  return !LEGACY_ESCROW_ADDRESSES.some((address) => address.toLowerCase() === current);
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
