import { createPublicClient, fallback, getAddress, http, type Address } from "viem";
import { base, baseSepolia } from "viem/chains";
import { pactEscrowAbi } from "@/lib/abi";
import { serverEscrowAddress, serverEscrowAddresses, serverEscrowFrom } from "@/lib/config-server";
import { asChainPact, type ChainPactView } from "@/lib/pact-view";
import { baseSepoliaTransport } from "@/lib/rpc";

export function serverClient() {
  return createPublicClient({
    chain: baseSepolia,
    transport: baseSepoliaTransport(),
  });
}

function baseTransport() {
  return fallback(
    [
      http("https://mainnet.base.org", { timeout: 6_000, retryCount: 0 }),
      http("https://base-rpc.publicnode.com", { timeout: 6_000, retryCount: 0 }),
    ],
    { rank: false, retryCount: 0 },
  );
}

export function signatureClients() {
  return [serverClient(), createPublicClient({ chain: base, transport: baseTransport() })];
}

export type ChainPact = ChainPactView & { escrow: Address };

export async function readPact(pactId: number, escrow?: string | null): Promise<ChainPact> {
  if (escrow) return readPactAt(pactId, serverEscrowFrom(escrow));
  let missing = false;
  for (const address of serverEscrowAddresses()) {
    try {
      return await readPactAt(pactId, address);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message === "That pact is not on Base Sepolia") {
        missing = true;
        continue;
      }
      throw error;
    }
  }
  if (missing) throw new Error("That pact is not on Base Sepolia");
  throw new Error("Could not reach Base Sepolia");
}

async function readPactAt(pactId: number, escrow: Address): Promise<ChainPact> {
  try {
    const result = asChainPact(
      await serverClient().readContract({
        address: escrow,
        abi: pactEscrowAbi,
        functionName: "getPact",
        args: [BigInt(pactId)],
      }),
    );
    return {
      escrow,
      client: getAddress(result.client),
      freelancer: getAddress(result.freelancer),
      token: getAddress(result.token),
      termsHash: result.termsHash,
      createdAt: result.createdAt,
      amounts: result.amounts,
      statuses: result.statuses,
      evidenceHashes: result.evidenceHashes,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("Escrow contract is not configured")) throw error;
    if (/UnknownPact|execution reverted|reverted/i.test(message)) {
      throw new Error("That pact is not on Base Sepolia");
    }
    throw new Error("Could not reach Base Sepolia");
  }
}

export function currentEscrowAddress() {
  return serverEscrowAddress();
}
