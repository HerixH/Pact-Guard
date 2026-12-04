import { isAddress, type Address } from "viem";
import { BASE_SEPOLIA_USDC } from "@/lib/config";

export function serverEscrowAddress(): Address {
  const value = process.env.NEXT_PUBLIC_ESCROW_ADDRESS?.trim();
  if (!value || !isAddress(value)) {
    throw new Error("Escrow contract is not configured");
  }
  return value;
}

export function serverUsdcAddress(): Address {
  const value = process.env.NEXT_PUBLIC_USDC_ADDRESS?.trim() || process.env.USDC_ADDRESS?.trim();
  if (value && isAddress(value)) return value;
  return BASE_SEPOLIA_USDC;
}
