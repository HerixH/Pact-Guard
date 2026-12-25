import {
  createPublicClient,
  fallback,
  getAddress,
  http,
  isAddress,
  namehash,
  zeroAddress,
  type Address,
  type Hex,
  type PublicClient,
} from "viem";
import { normalize } from "viem/ens";
import { base, baseSepolia } from "viem/chains";
import { basenameNetwork, type BasenameNetwork } from "@/lib/basename-input";
import { baseSepoliaTransport } from "@/lib/rpc";

export type { BasenameNetwork };
export { basenameNetwork, looksLikeRecipient } from "@/lib/basename-input";

export type ResolvedRecipient = {
  input: string;
  address: Address;
  name: string;
  network: BasenameNetwork | null;
};

type BasenameChain = {
  network: BasenameNetwork;
  suffix: string;
  coinType: bigint;
  registry: Address;
  resolver: Address;
  legacyResolver: Address;
  reverseRegistrar: Address;
  l2ReverseRegistrar: Address;
};

const CHAINS: Record<BasenameNetwork, BasenameChain> = {
  "base-sepolia": {
    network: "base-sepolia",
    suffix: ".basetest.eth",
    coinType: 2147568180n,
    registry: "0x1493b2567056c2181630115660963E13A8E32735",
    resolver: "0x85C87e548091f204C2d0350b39ce1874f02197c6",
    legacyResolver: "0x6533C94869D28fAA8dF77cc63f9e2b2D6Cf77eBA",
    reverseRegistrar: "0x876eF94ce0773052a2f81921E70FF25a5e76841f",
    l2ReverseRegistrar: "0x00000BeEF055f7934784D6d81b6BC86665630dbA",
  },
  base: {
    network: "base",
    suffix: ".base.eth",
    coinType: 2147492101n,
    registry: "0xB94704422c2a1E396835A571837Aa5AE53285a95",
    resolver: "0x426fA03fB86E510d0Dd9F70335Cf102a98b10875",
    legacyResolver: "0xC6d566A56A1aFf6508b41f6c90ff131615583BCD",
    reverseRegistrar: "0x79EA96012eEa67A83431F1701B3dFf7e37F9E282",
    l2ReverseRegistrar: "0x0000000000D8e504002cC26E3Ec46D81971C1664",
  },
};

const registryAbi = [
  {
    type: "function",
    name: "resolver",
    stateMutability: "view",
    inputs: [{ name: "node", type: "bytes32" }],
    outputs: [{ type: "address" }],
  },
] as const;

const resolverAbi = [
  {
    type: "function",
    name: "addr",
    stateMutability: "view",
    inputs: [{ name: "node", type: "bytes32" }],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "addr",
    stateMutability: "view",
    inputs: [
      { name: "node", type: "bytes32" },
      { name: "coinType", type: "uint256" },
    ],
    outputs: [{ type: "bytes" }],
  },
  {
    type: "function",
    name: "name",
    stateMutability: "view",
    inputs: [{ name: "node", type: "bytes32" }],
    outputs: [{ type: "string" }],
  },
] as const;

const reverseRegistrarAbi = [
  {
    type: "function",
    name: "node",
    stateMutability: "view",
    inputs: [{ name: "addr", type: "address" }],
    outputs: [{ type: "bytes32" }],
  },
] as const;

const l2ReverseAbi = [
  {
    type: "function",
    name: "nameForAddr",
    stateMutability: "view",
    inputs: [{ name: "addr", type: "address" }],
    outputs: [{ type: "string" }],
  },
] as const;

const CACHE_MS = 5 * 60 * 1000;
const nameCache = new Map<string, { expires: number; value: string | null }>();
const addressCache = new Map<string, { expires: number; value: ResolvedRecipient }>();

let sepoliaClient: PublicClient | null = null;
let mainnetClient: PublicClient | null = null;

function clientFor(network: BasenameNetwork): PublicClient {
  if (network === "base-sepolia") {
    sepoliaClient ??= createPublicClient({ chain: baseSepolia, transport: baseSepoliaTransport() }) as PublicClient;
    return sepoliaClient;
  }
  mainnetClient ??= createPublicClient({
    chain: base,
    transport: fallback(
      [
        http("https://mainnet.base.org", { timeout: 4_000, retryCount: 0 }),
        http("https://base-rpc.publicnode.com", { timeout: 4_000, retryCount: 0 }),
      ],
      { rank: false, retryCount: 0 },
    ),
  }) as PublicClient;
  return mainnetClient;
}

function cachedName(wallet: string): string | null | undefined {
  const hit = nameCache.get(wallet);
  if (!hit || hit.expires < Date.now()) return undefined;
  return hit.value;
}

function storeName(wallet: string, value: string | null) {
  nameCache.set(wallet, { expires: Date.now() + CACHE_MS, value });
}

function bytesToAddress(value: Hex | string): Address | null {
  const hex = value.startsWith("0x") ? value.slice(2) : value;
  if (hex.length !== 40) return null;
  const address = `0x${hex}` as Address;
  if (!isAddress(address) || address.toLowerCase() === zeroAddress) return null;
  return getAddress(address);
}

async function readAddress(client: PublicClient, resolver: Address, node: Hex, coinType: bigint): Promise<Address | null> {
  try {
    const encoded = await client.readContract({
      address: resolver,
      abi: resolverAbi,
      functionName: "addr",
      args: [node, coinType],
    });
    const fromCoin = bytesToAddress(encoded);
    if (fromCoin) return fromCoin;
  } catch {
    // Older resolvers only implement addr(bytes32).
  }
  try {
    const address = await client.readContract({
      address: resolver,
      abi: resolverAbi,
      functionName: "addr",
      args: [node],
    });
    if (!address || address.toLowerCase() === zeroAddress) return null;
    return getAddress(address);
  } catch {
    return null;
  }
}

async function resolverFor(client: PublicClient, chain: BasenameChain, node: Hex): Promise<Address> {
  try {
    const resolver = await client.readContract({
      address: chain.registry,
      abi: registryAbi,
      functionName: "resolver",
      args: [node],
    });
    if (resolver && resolver.toLowerCase() !== zeroAddress) return getAddress(resolver);
  } catch {
    // Fall through to the published default resolver.
  }
  return chain.resolver;
}

export async function resolveBasename(raw: string): Promise<ResolvedRecipient> {
  const input = raw.trim();
  const network = basenameNetwork(input);
  if (!network) throw new Error("Enter a wallet or a Basename ending in .basetest.eth or .base.eth.");
  let name: string;
  try {
    name = normalize(input);
  } catch {
    throw new Error("That Basename is not a valid name.");
  }
  const cached = addressCache.get(name);
  if (cached && cached.expires >= Date.now()) return cached.value;

  const chain = CHAINS[network];
  const client = clientFor(network);
  const node = namehash(name);
  const resolver = await resolverFor(client, chain, node);
  const address =
    (await readAddress(client, resolver, node, chain.coinType)) ??
    (await readAddress(client, resolver, node, 60n)) ??
    (resolver.toLowerCase() === chain.resolver.toLowerCase() ? null : await readAddress(client, chain.resolver, node, chain.coinType));
  if (!address) throw new Error(`${name} does not point to a wallet.`);

  const resolved = { input, address, name, network };
  addressCache.set(name, { expires: Date.now() + CACHE_MS, value: resolved });
  return resolved;
}

export async function resolveRecipient(raw: string): Promise<ResolvedRecipient> {
  const input = raw.trim();
  if (isAddress(input, { strict: false })) {
    const address = getAddress(input);
    const name = (await reverseBasename(address)) ?? "";
    return { input, address, name, network: name ? basenameNetwork(name) : null };
  }
  return resolveBasename(input);
}

async function readPrimaryName(network: BasenameNetwork, wallet: Address): Promise<string | null> {
  const chain = CHAINS[network];
  const client = clientFor(network);
  const candidates: string[] = [];

  try {
    const ensip = await client.readContract({
      address: chain.l2ReverseRegistrar,
      abi: l2ReverseAbi,
      functionName: "nameForAddr",
      args: [wallet],
    });
    if (ensip.trim()) candidates.push(ensip.trim());
  } catch {
    // The ENSIP-19 record is optional.
  }

  try {
    const node = await client.readContract({
      address: chain.reverseRegistrar,
      abi: reverseRegistrarAbi,
      functionName: "node",
      args: [wallet],
    });
    const legacy = await client.readContract({
      address: chain.legacyResolver,
      abi: resolverAbi,
      functionName: "name",
      args: [node],
    });
    if (legacy.trim()) candidates.push(legacy.trim());
  } catch {
    // The legacy reverse record is optional.
  }

  for (const candidate of candidates) {
    if (basenameNetwork(candidate) !== network) continue;
    try {
      const resolved = await resolveBasename(candidate);
      if (resolved.address.toLowerCase() === wallet.toLowerCase()) return resolved.name;
    } catch {
      continue;
    }
  }
  return null;
}

export async function reverseBasename(wallet: string): Promise<string | null> {
  if (!isAddress(wallet)) return null;
  const address = getAddress(wallet);
  const key = address.toLowerCase();
  const cached = cachedName(key);
  if (cached !== undefined) return cached;

  const sepolia = await readPrimaryName("base-sepolia", address);
  if (sepolia) {
    storeName(key, sepolia);
    return sepolia;
  }
  const mainnet = await readPrimaryName("base", address);
  storeName(key, mainnet);
  return mainnet;
}

export async function reverseBasenames(wallets: string[]): Promise<Record<string, string | null>> {
  const unique = [...new Set(wallets.filter((wallet) => isAddress(wallet)).map((wallet) => getAddress(wallet).toLowerCase()))].slice(0, 40);
  const names: Record<string, string | null> = {};
  const queue = [...unique];
  async function worker() {
    while (queue.length > 0) {
      const wallet = queue.shift();
      if (!wallet) return;
      names[wallet] = await reverseBasename(wallet);
    }
  }
  await Promise.all(Array.from({ length: Math.min(5, unique.length) }, () => worker()));
  return names;
}

export function walletLine(name: string | null | undefined, address: string): string {
  const clean = name?.trim();
  if (!clean) return address;
  return `${clean} · ${address}`;
}
