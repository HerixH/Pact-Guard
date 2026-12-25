import { getAddress, keccak256, toBytes, type Address, type Hex } from "viem";

export const SIGNATURE_TTL_MS = 10 * 60 * 1000;

export function normalizeSignature(value: unknown): Hex | null {
  const nested = value && typeof value === "object" && "signature" in value ? (value as { signature: unknown }).signature : null;
  const raw = typeof value === "string" ? value : typeof nested === "string" ? nested : "";
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const hex = (trimmed.startsWith("0x") || trimmed.startsWith("0X") ? `0x${trimmed.slice(2)}` : `0x${trimmed}`) as Hex;
  if (!/^0x[0-9a-fA-F]+$/.test(hex) || (hex.length - 2) % 2 !== 0 || hex.length < 4) return null;
  return hex;
}

export function signatureCandidates(signature: Hex): Hex[] {
  if ((signature.length - 2) / 2 !== 64) return [signature];
  return [`${signature}1b`, `${signature}1c`, `${signature}00`, `${signature}01`];
}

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
