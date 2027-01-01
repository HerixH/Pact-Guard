import { getAddress, isAddress, type Address } from "viem";
import { pactEscrowAbi } from "@/lib/abi";
import { serverClient } from "@/lib/chain";
import { serverEscrowAddresses } from "@/lib/config-server";
import { asChainPact } from "@/lib/pact-view";
import { prisma } from "@/lib/prisma";
import { walletAgeFor, type WalletAge } from "@/lib/wallet-age";

export type ReputationCard = {
  wallet: string;
  name: string;
  age: WalletAge;
  onChain: null | {
    releasedCount: string;
    releasedVolume: string;
    pactCount: number;
    truncated: boolean;
    asClient: number;
    asFreelancer: number;
    funded: number;
    submitted: number;
    released: number;
    refunded: number;
    disputed: number;
  };
  saved: { asClient: number; asFreelancer: number };
  agreements: { id: number; escrow: string; title: string; role: "client" | "freelancer" }[];
};

export async function reputationFor(wallet: string): Promise<ReputationCard | null> {
  if (!isAddress(wallet)) return null;
  const address = getAddress(wallet);
  const key = address.toLowerCase();
  const [profile, savedPacts, onChain, age] = await Promise.all([
    prisma.profile.findUnique({ where: { wallet: key } }),
    prisma.pactRecord.findMany({
      where: { OR: [{ client: key }, { freelancer: key }] },
      orderBy: { createdAt: "desc" },
    }),
    readChain(address),
    walletAgeFor(address),
  ]);
  return {
    wallet: key,
    name: profile?.name ?? "",
    age,
    onChain,
    saved: {
      asClient: savedPacts.filter((pact) => pact.client === key).length,
      asFreelancer: savedPacts.filter((pact) => pact.freelancer === key).length,
    },
    agreements: savedPacts.map((pact) => ({
      id: pact.id,
      escrow: pact.escrow,
      title: pact.title,
      role: pact.client === key ? ("client" as const) : ("freelancer" as const),
    })),
  };
}

async function readChain(address: Address): Promise<ReputationCard["onChain"]> {
  let escrows: Address[];
  try {
    escrows = serverEscrowAddresses();
  } catch {
    return null;
  }
  const client = serverClient();
  const counts = { asClient: 0, asFreelancer: 0, funded: 0, submitted: 0, released: 0, refunded: 0, disputed: 0 };
  const key = address.toLowerCase();
  let releasedCount = 0n;
  let releasedVolume = 0n;
  let pactCount = 0;
  let truncated = false;

  for (const escrow of escrows) {
    const [count, volume, ids] = await Promise.all([
      client.readContract({ address: escrow, abi: pactEscrowAbi, functionName: "releasedCount", args: [address] }),
      client.readContract({ address: escrow, abi: pactEscrowAbi, functionName: "releasedVolume", args: [address] }),
      client.readContract({ address: escrow, abi: pactEscrowAbi, functionName: "getPartyPacts", args: [address] }),
    ]);
    releasedCount += count;
    releasedVolume += volume;
    pactCount += ids.length;
    const limited = ids.slice(0, 40);
    if (ids.length > limited.length) truncated = true;
    const rows = await Promise.all(
      limited.map((id) =>
        client.readContract({ address: escrow, abi: pactEscrowAbi, functionName: "getPact", args: [id] }),
      ),
    );
    for (const row of rows) {
      const pact = asChainPact(row);
      if (pact.client.toLowerCase() === key) counts.asClient += 1;
      if (pact.freelancer.toLowerCase() === key) counts.asFreelancer += 1;
      for (const status of pact.statuses) {
        const code = Number(status);
        if (code === 1) counts.funded += 1;
        if (code === 2) counts.submitted += 1;
        if (code === 3) counts.released += 1;
        if (code === 4) counts.refunded += 1;
        if (code === 5) counts.disputed += 1;
      }
    }
  }

  return {
    releasedCount: releasedCount.toString(),
    releasedVolume: releasedVolume.toString(),
    pactCount,
    truncated,
    ...counts,
  };
}