import { fallback, http, type Transport } from "viem";

const publicRpcs = [
  "https://base-sepolia-rpc.publicnode.com",
  "https://base-sepolia.drpc.org",
  "https://sepolia.base.org",
];

export function baseSepoliaTransport(): Transport {
  const configured = process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC?.trim();
  const custom = configured && !publicRpcs.includes(configured) ? [configured] : [];
  const urls = [...custom, ...publicRpcs];
  return fallback(
    urls.map((url) => http(url, { timeout: 4_000, retryCount: 0 })),
    { rank: false, retryCount: 0 },
  );
}
