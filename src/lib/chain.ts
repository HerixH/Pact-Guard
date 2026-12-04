import { createPublicClient, getAddress, http } from "viem";
import { baseSepolia } from "viem/chains";
import { pactEscrowAbi } from "@/lib/abi";
import { serverEscrowAddress } from "@/lib/config-server";
import { asChainPact, type ChainPactView } from "@/lib/pact-view";

export function serverClient() {
  return createPublicClient({
    chain: baseSepolia,
    transport: http(process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC || baseSepolia.rpcUrls.default.http[0]),
  });
}

export type ChainPact = ChainPactView;

export async function readPact(pactId: number): Promise<ChainPact> {
  try {
    const result = asChainPact(
      await serverClient().readContract({
        address: serverEscrowAddress(),
        abi: pactEscrowAbi,
        functionName: "getPact",
        args: [BigInt(pactId)],
      }),
    );
    return {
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
