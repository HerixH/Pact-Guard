import { parseAbiItem } from "viem";
import { pactEscrowAbi } from "@/lib/abi";
import { readPact, serverClient } from "@/lib/chain";
import { DISPUTE_WINDOW, RESPONSE_WINDOW } from "@/lib/timeout";

const disputedEvent = parseAbiItem("event MilestoneDisputed(uint256 indexed pactId, uint256 indexed index, address by)");
const submittedEvent = parseAbiItem("event MilestoneSubmitted(uint256 indexed pactId, uint256 indexed index, bytes32 evidenceHash)");
const releasedEvent = parseAbiItem("event MilestoneReleased(uint256 indexed pactId, uint256 indexed index, address freelancer, uint256 amount)");
const refundedEvent = parseAbiItem("event MilestoneRefunded(uint256 indexed pactId, uint256 indexed index, uint256 amount)");

export type PactClock = {
  enforceable: boolean;
  disputeWindow: number;
  responseWindow: number;
  waitingSince: number[];
};

export async function readPactClock(pactId: number, escrow?: string | null): Promise<PactClock> {
  const pact = await readPact(pactId, escrow);
  try {
    const clocks = await serverClient().readContract({
      address: pact.escrow,
      abi: pactEscrowAbi,
      functionName: "milestoneClocks",
      args: [BigInt(pactId)],
    });
    return {
      enforceable: true,
      disputeWindow: Number(clocks[1]),
      responseWindow: Number(clocks[2]),
      waitingSince: clocks[0].map((value) => Number(value)),
    };
  } catch {
    return {
      enforceable: false,
      disputeWindow: DISPUTE_WINDOW,
      responseWindow: RESPONSE_WINDOW,
      waitingSince: await eventStarts(pact.escrow, pactId, pact.statuses.map((status) => Number(status)), Number(pact.createdAt)),
    };
  }
}

async function eventStarts(escrow: `0x${string}`, pactId: number, statuses: number[], createdAt: number): Promise<number[]> {
  const fromBlock = await blockNear(createdAt);
  const [disputed, submitted, released, refunded] = await Promise.all([
    logs(escrow, disputedEvent, pactId, fromBlock),
    logs(escrow, submittedEvent, pactId, fromBlock),
    logs(escrow, releasedEvent, pactId, fromBlock),
    logs(escrow, refundedEvent, pactId, fromBlock),
  ]);

  return statuses.map((status, index) => {
    if (status === 5) return latestTime(disputed, index) || createdAt;
    if (status === 2) return latestTime(submitted, index) || createdAt;
    if (status === 1) {
      if (index === 0) return createdAt;
      const previous = statuses[index - 1];
      if (previous === 3) return latestTime(released, index - 1) || 0;
      if (previous === 4) return latestTime(refunded, index - 1) || 0;
      return 0;
    }
    return 0;
  });
}

async function logs(
  escrow: `0x${string}`,
  event: typeof disputedEvent | typeof submittedEvent | typeof releasedEvent | typeof refundedEvent,
  pactId: number,
  fromBlock: bigint,
) {
  const client = serverClient();
  const latest = await client.getBlockNumber();
  const found: { index: number; blockNumber: bigint }[] = [];
  for (let start = fromBlock; start <= latest; start += 40_000n) {
    const end = start + 39_999n > latest ? latest : start + 39_999n;
    const chunk = await client.getLogs({
      address: escrow,
      event,
      args: { pactId: BigInt(pactId) },
      fromBlock: start,
      toBlock: end,
    });
    for (const log of chunk) {
      found.push({ index: Number(log.args.index ?? 0), blockNumber: log.blockNumber ?? 0n });
    }
  }
  const times = new Map<number, number>();
  for (const item of found) {
    const block = await client.getBlock({ blockNumber: item.blockNumber });
    times.set(item.index, Number(block.timestamp));
  }
  return times;
}

function latestTime(times: Map<number, number>, index: number): number {
  return times.get(index) ?? 0;
}

async function blockNear(timestamp: number): Promise<bigint> {
  const client = serverClient();
  const latest = await client.getBlockNumber();
  const head = await client.getBlock({ blockNumber: latest });
  const age = Math.max(0, Number(head.timestamp) - (timestamp - 120));
  let from = latest > BigInt(Math.ceil(age / 2) + 2_000) ? latest - BigInt(Math.ceil(age / 2) + 2_000) : 0n;
  let block = await client.getBlock({ blockNumber: from });
  while (from > 0n && Number(block.timestamp) > timestamp - 120) {
    from = from > 20_000n ? from - 20_000n : 0n;
    block = await client.getBlock({ blockNumber: from });
  }
  return from;
}
