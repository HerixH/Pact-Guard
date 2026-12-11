import { decodeEventLog, erc20Abi, getAddress, isHash, type TransactionReceipt } from "viem";
import { pactEscrowAbi } from "@/lib/abi";
import { serverClient } from "@/lib/chain";
import { usdcAddress } from "@/lib/config";
import { prisma } from "@/lib/prisma";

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
  const escrow = process.env.NEXT_PUBLIC_ESCROW_ADDRESS?.trim().toLowerCase();
  let escrowTitle = "";
  let escrowDetail = "";
  let escrowTo: string | null = null;
  let escrowAmount: bigint | null = null;
  if (escrow) {
    for (const log of receipt.logs) {
      if (log.address.toLowerCase() !== escrow) continue;
      try {
        const decoded = decodeEventLog({ abi: pactEscrowAbi, data: log.data, topics: log.topics });
        if (decoded.eventName === "MilestoneReleased") {
          escrowTitle = "Release confirmed";
          escrowDetail = "PactGuard read this release on Base Sepolia. The contract sent the USDC.";
          escrowTo = getAddress(decoded.args.freelancer).toLowerCase();
          escrowAmount = decoded.args.amount;
        } else if (decoded.eventName === "MilestoneRefunded") {
          escrowTitle = "Refund confirmed";
          escrowDetail = "PactGuard read this refund on Base Sepolia. The contract returned the USDC.";
          escrowAmount = decoded.args.amount;
        } else if (decoded.eventName === "PactCreated") {
          escrowTitle = "Escrow confirmed";
          escrowDetail = "PactGuard read this lock on Base Sepolia. The USDC is in the contract.";
          escrowAmount = decoded.args.total;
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
