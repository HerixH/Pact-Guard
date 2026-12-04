import { isAddress, type Address } from "viem";

export const BASE_SEPOLIA_USDC = "0x036CbD53842c5426634e7929541eC2318f3dCF7e" as Address;

export const FAUCETS = {
  eth: "https://portal.cdp.coinbase.com/products/faucet",
  usdc: "https://faucet.circle.com/",
} as const;

export function escrowAddress(): Address | undefined {
  const value = process.env.NEXT_PUBLIC_ESCROW_ADDRESS?.trim();
  if (!value || !isAddress(value)) return undefined;
  return value;
}

export function usdcAddress(): Address {
  const value = process.env.NEXT_PUBLIC_USDC_ADDRESS?.trim();
  if (value && isAddress(value)) return value;
  return BASE_SEPOLIA_USDC;
}

export const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;
