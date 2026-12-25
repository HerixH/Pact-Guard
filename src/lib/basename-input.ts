import { isAddress } from "viem";

export type BasenameNetwork = "base-sepolia" | "base";

export function basenameNetwork(value: string): BasenameNetwork | null {
  const name = value.trim().toLowerCase();
  if (name.endsWith(".basetest.eth") && name.length > ".basetest.eth".length) return "base-sepolia";
  if (name.endsWith(".base.eth") && name.length > ".base.eth".length) return "base";
  return null;
}

export function looksLikeRecipient(value: string): boolean {
  const trimmed = value.trim();
  return isAddress(trimmed, { strict: false }) || basenameNetwork(trimmed) !== null;
}
