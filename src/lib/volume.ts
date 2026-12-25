import { pactEscrowAbi } from "@/lib/abi";
import { serverClient } from "@/lib/chain";
import { serverEscrowAddresses } from "@/lib/config-server";
import { asChainPact } from "@/lib/pact-view";
import { prisma } from "@/lib/prisma";

export type BaseStats = {
  volume: bigint;
  settlementSeconds: number;
};

export async function transactedOnBase(): Promise<bigint> {
  const stats = await baseStats();
  return stats.volume;
}

export async function baseStats(): Promise<BaseStats> {
  const [pay, escrow, settlementSeconds] = await Promise.all([payVolume(), escrowVolume(), readSettlementSeconds()]);
  return { volume: pay + escrow, settlementSeconds };
}

async function payVolume(): Promise<bigint> {
  try {
    const rows = await prisma.paymentRecord.findMany({ select: { amount: true } });
    return rows.reduce((total, row) => total + BigInt(row.amount || "0"), 0n);
  } catch {
    return 0n;
  }
}

async function readSettlementSeconds(): Promise<number> {
  const client = serverClient();
  const deltas: number[] = [];
  try {
    const rows = await prisma.paymentRecord.findMany({
      select: { txHash: true },
      orderBy: { createdAt: "desc" },
      take: 6,
    });
    for (const row of rows) {
      if (!/^0x[0-9a-fA-F]{64}$/.test(row.txHash)) continue;
      try {
        const receipt = await client.getTransactionReceipt({ hash: row.txHash as `0x${string}` });
        if (receipt.blockNumber === 0n) continue;
        const [block, previous] = await Promise.all([
          client.getBlock({ blockNumber: receipt.blockNumber }),
          client.getBlock({ blockNumber: receipt.blockNumber - 1n }),
        ]);
        const delta = Number(block.timestamp - previous.timestamp);
        if (delta > 0) deltas.push(delta);
      } catch {
        // A missing receipt does not change the volume already counted.
      }
    }
  } catch {
    // Fall through to the current Base block time.
  }

  if (deltas.length === 0) {
    try {
      const latest = await client.getBlockNumber();
      if (latest > 0n) {
        const [block, previous] = await Promise.all([
          client.getBlock({ blockNumber: latest }),
          client.getBlock({ blockNumber: latest - 1n }),
        ]);
        const delta = Number(block.timestamp - previous.timestamp);
        if (delta > 0) return delta;
      }
    } catch {
      return 2;
    }
    return 2;
  }

  return Math.max(1, Math.round(deltas.reduce((total, delta) => total + delta, 0) / deltas.length));
}

async function escrowVolume(): Promise<bigint> {
  try {
    const addresses = serverEscrowAddresses();
    const totals = await Promise.all(addresses.map((address) => escrowVolumeAt(address)));
    return totals.reduce((total, amount) => total + amount, 0n);
  } catch {
    return 0n;
  }
}

async function escrowVolumeAt(address: `0x${string}`): Promise<bigint> {
  const client = serverClient();
  const next = await client.readContract({
    address,
    abi: pactEscrowAbi,
    functionName: "nextPactId",
  });
  const count = Number(next);
  if (!Number.isFinite(count) || count <= 0) return 0n;
  const results = await client.multicall({
    contracts: Array.from({ length: count }, (_, pactId) => ({
      address,
      abi: pactEscrowAbi,
      functionName: "getPact" as const,
      args: [BigInt(pactId)] as const,
    })),
    allowFailure: true,
  });
  let total = 0n;
  for (const result of results) {
    if (result.status !== "success") continue;
    const pact = asChainPact(result.result);
    for (const amount of pact.amounts) total += amount;
  }
  return total;
}
