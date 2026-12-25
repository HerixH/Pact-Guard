import { decodeEventLog, erc20Abi, getAddress, isHash, type TransactionReceipt } from "viem";
import { pactEscrowAbi } from "@/lib/abi";
import { readPact, serverClient } from "@/lib/chain";
import { knownEscrowAddresses, usdcAddress } from "@/lib/config";
import { prisma } from "@/lib/prisma";
import { formatUsdc } from "@/lib/usdc";

type Transfer = { from: string; to: string; value: bigint };

export function pickUsdcTransfer(receipt: TransactionReceipt, token: string): Transfer | undefined {
  const signer = receipt.from.toLowerCase();
  const transfers: Transfer[] = [];
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== token) continue;
    try {
      const decoded = decodeEventLog({ abi: erc20Abi, data: log.data, topics: log.topics });
      if (decoded.eventName !== "Transfer") continue;
      transfers.push({
        from: getAddress(decoded.args.from).toLowerCase(),
        to: getAddress(decoded.args.to).toLowerCase(),
        value: decoded.args.value,
      });
    } catch {
      continue;
    }
  }
  return transfers.find((item) => item.from === signer && item.value > 0n) ?? transfers.find((item) => item.from !== item.to && item.value > 0n);
}

export type ConfirmedTx = {
  found: true;
  hash: string;
  success: boolean;
  title: string;
  detail: string;
  from: string | null;
  to: string | null;
  amount: bigint | null;
  note: string;
  blockNumber: string;
  confirmedAt: number | null;
  pactId: string | null;
  milestone: string | null;
  escrow: string | null;
};

export type TxLookup = ConfirmedTx | { found: false; hash: string; reason: "invalid" | "missing" };

export async function confirmTransaction(raw: string): Promise<TxLookup> {
  const hash = raw.trim();
  if (!isHash(hash)) return { found: false, hash, reason: "invalid" };
  let receipt: TransactionReceipt;
  try {
    receipt = await serverClient().getTransactionReceipt({ hash });
  } catch {
    return { found: false, hash, reason: "missing" };
  }

  const payment = await prisma.paymentRecord.findUnique({ where: { txHash: hash.toLowerCase() } });
  const note = payment?.note ?? "";
  const stamp = await chainStamp(receipt);
  const transfer = pickUsdcTransfer(receipt, usdcAddress().toLowerCase());
  const escrows = knownEscrowAddresses().map((address) => address.toLowerCase());
  let escrowTitle = "";
  let escrowDetail = "";
  let escrowTo: string | null = null;
  let escrowAmount: bigint | null = null;
  let pactId: string | null = null;
  let milestone: string | null = null;
  let escrowAddress: string | null = null;
  if (escrows.length > 0) {
    for (const log of receipt.logs) {
      const logEscrow = log.address.toLowerCase();
      if (!escrows.includes(logEscrow)) continue;
      try {
        const decoded = decodeEventLog({ abi: pactEscrowAbi, data: log.data, topics: log.topics });
        escrowAddress = logEscrow;
        if (decoded.eventName === "MilestoneReleased") {
          pactId = decoded.args.pactId.toString();
          milestone = (decoded.args.index + 1n).toString();
          escrowTitle = "Release confirmed";
          escrowDetail = `Pact #${pactId}, milestone ${milestone}. The contract sent ${formatUsdc(decoded.args.amount)} USDC to the freelancer.`;
          escrowTo = getAddress(decoded.args.freelancer).toLowerCase();
          escrowAmount = decoded.args.amount;
        } else if (decoded.eventName === "MilestoneRefunded") {
          pactId = decoded.args.pactId.toString();
          milestone = (decoded.args.index + 1n).toString();
          escrowTitle = "Refund confirmed";
          escrowAmount = decoded.args.amount;
          try {
            const pact = await readPact(Number(decoded.args.pactId), logEscrow);
            escrowTo = pact.client.toLowerCase();
          } catch {
            escrowTo = transfer?.to ?? null;
          }
          escrowDetail = `Pact #${pactId}, milestone ${milestone}. The contract returned ${formatUsdc(decoded.args.amount)} USDC to the client.`;
        } else if (decoded.eventName === "PactCreated") {
          pactId = decoded.args.pactId.toString();
          escrowTitle = "Escrow confirmed";
          escrowDetail = `Pact #${pactId}. The USDC is locked in the contract.`;
          escrowAmount = decoded.args.total;
          escrowTo = logEscrow;
        }
      } catch {
        continue;
      }
    }
  }

  if (!receipt.status || receipt.status === "reverted") {
    return {
      found: true,
      hash,
      success: false,
      title: "Transaction failed",
      detail: "Base Sepolia included this hash, and the transaction reverted. No USDC moved.",
      from: receipt.from.toLowerCase(),
      to: null,
      amount: null,
      note,
      pactId: null,
      milestone: null,
      escrow: null,
      ...stamp,
    };
  }

  if (escrowTitle) {
    return {
      found: true,
      hash,
      success: true,
      title: escrowTitle,
      detail: escrowDetail,
      from: receipt.from.toLowerCase(),
      to: escrowTo ?? transfer?.to ?? null,
      amount: escrowAmount ?? transfer?.value ?? null,
      note,
      pactId,
      milestone,
      escrow: escrowAddress,
      ...stamp,
    };
  }

  if (transfer) {
    return {
      found: true,
      hash,
      success: true,
      title: "Payment confirmed",
      detail: "PactGuard read this USDC transfer on Base Sepolia.",
      from: transfer.from,
      to: transfer.to,
      amount: transfer.value,
      note,
      pactId: null,
      milestone: null,
      escrow: null,
      ...stamp,
    };
  }

  return {
    found: true,
    hash,
    success: true,
    title: "Transaction confirmed",
    detail: "PactGuard read this hash on Base Sepolia. It did not transfer USDC.",
    from: receipt.from.toLowerCase(),
    to: null,
    amount: null,
    note,
    pactId: null,
    milestone: null,
    escrow: null,
    ...stamp,
  };
}

async function chainStamp(receipt: TransactionReceipt): Promise<{ blockNumber: string; confirmedAt: number | null }> {
  const blockNumber = receipt.blockNumber.toString();
  try {
    const block = await serverClient().getBlock({ blockNumber: receipt.blockNumber });
    return { blockNumber, confirmedAt: Number(block.timestamp) };
  } catch {
    return { blockNumber, confirmedAt: null };
  }
}
