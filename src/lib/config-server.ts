import { getAddress, isAddress, type Address } from "viem";
import { BASE_SEPOLIA_USDC, isKnownEscrow, knownEscrowAddresses } from "@/lib/config";

export function serverEscrowAddress(): Address {
  const value = process.env.NEXT_PUBLIC_ESCROW_ADDRESS?.trim();
  if (!value || !isAddress(value)) {
    throw new Error("Escrow contract is not configured");
  }
  return value;
}

export function serverEscrowAddresses(): Address[] {
  const addresses = knownEscrowAddresses();
  if (addresses.length === 0) throw new Error("Escrow contract is not configured");
  return addresses;
}

export function serverEscrowFrom(value: string | null | undefined): Address {
  if (value) {
    if (!isKnownEscrow(value)) throw new Error("Unknown escrow contract");
    return getAddress(value);
  }
  return serverEscrowAddress();
}

export function serverUsdcAddress(): Address {
  const value = process.env.NEXT_PUBLIC_USDC_ADDRESS?.trim() || process.env.USDC_ADDRESS?.trim();
  if (value && isAddress(value)) return value;
  return BASE_SEPOLIA_USDC;
}
