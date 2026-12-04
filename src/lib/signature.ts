import { getAddress, keccak256, toBytes, type Address, type Hex } from "viem";

export const SIGNATURE_TTL_MS = 10 * 60 * 1000;

export function payloadHash(value: unknown): Hex {
  return keccak256(toBytes(stableStringify(value)));
}

export function pactMessage(action: string, wallet: Address, nonce: number, payload: Hex): string {
  return [
    "PactGuard v0.1",
    `Action: ${action}`,
    `Wallet: ${getAddress(wallet).toLowerCase()}`,
    `Nonce: ${nonce}`,
    `Payload: ${payload}`,
  ].join("\n");
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entry]) => entry !== undefined)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${stableStringify(entry)}`).join(",")}}`;
}
