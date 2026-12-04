import { decodeEventLog, erc20Abi, getAddress, isAddress, isHash } from "viem";
import { z } from "zod";
import { serverClient } from "@/lib/chain";
import { usdcAddress } from "@/lib/config";
import { chosenEmail, contactFor, partyLabel } from "@/lib/contacts";
import { isEmail } from "@/lib/format";
import { toErrorResponse } from "@/lib/http";
import { originFrom, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { formatUsdc } from "@/lib/usdc";
import { NextResponse } from "next/server";

const emailField = z.string().trim().toLowerCase().max(200).default("").refine(isEmail, "Enter a valid email");

const bodySchema = z.object({
  txHash: z.string().refine((value) => isHash(value), "Missing transaction"),
  note: z.string().max(280).default(""),
  senderEmail: emailField,
  recipientEmail: emailField,
});

export async function GET(request: Request) {
  const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
  if (!isAddress(wallet)) return NextResponse.json({ payments: [] });
  const address = getAddress(wallet).toLowerCase();
  const payments = await prisma.paymentRecord.findMany({
    where: { OR: [{ sender: address }, { recipient: address }] },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return NextResponse.json({ payments });
}

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const existing = await prisma.paymentRecord.findUnique({ where: { txHash: body.txHash.toLowerCase() } });
    if (existing) return NextResponse.json({ ok: true, payment: existing });

    const receipt = await serverClient().getTransactionReceipt({ hash: body.txHash });
    if (receipt.status !== "success") throw new Error("The payment transaction did not succeed");
    const token = usdcAddress().toLowerCase();
    const signer = receipt.from.toLowerCase();
    const transfers: { from: string; to: string; value: bigint }[] = [];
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
    const transfer = transfers.find((item) => item.from === signer && item.value > 0n) ?? transfers.find((item) => item.from !== item.to && item.value > 0n);
    if (!transfer) throw new Error("That transaction did not transfer testnet USDC");
    if (transfer.from === transfer.to) throw new Error("Choose a different recipient");
    if (transfer.value <= 0n) throw new Error("The transfer amount must be greater than zero");

    const payment = await prisma.paymentRecord.create({
      data: {
        sender: transfer.from,
        recipient: transfer.to,
        amount: transfer.value.toString(),
        note: body.note.trim(),
        txHash: body.txHash.toLowerCase(),
      },
    });
    const [senderContact, recipientContact] = await Promise.all([
      contactFor(transfer.from),
      contactFor(transfer.to),
    ]);
    const senderEmail = chosenEmail(body.senderEmail, senderContact.email);
    const recipientEmail = chosenEmail(body.recipientEmail, recipientContact.email);
    const amount = formatUsdc(transfer.value);
    const noteLine = payment.note ? `\n\nNote: ${payment.note}` : "";
    const link = `${originFrom(request)}/pay`;
    const txLink = `https://sepolia.basescan.org/tx/${payment.txHash}`;
    const [senderMailed, recipientMailed] = await Promise.all([
      sendMail({
        to: senderEmail,
        subject: `You sent ${amount} USDC`,
        text: `You sent ${amount} USDC to ${partyLabel(recipientContact.name, transfer.to)}.${noteLine}\n\nTransaction ${txLink}\nOpen ${link}`,
      }),
      sendMail({
        to: recipientEmail,
        subject: `You received ${amount} USDC`,
        text: `${partyLabel(senderContact.name, transfer.from)} sent you ${amount} USDC on PactGuard Pay.${noteLine}\n\nTransaction ${txLink}\nOpen ${link}`,
      }),
    ]);
    return NextResponse.json({ ok: true, payment, senderMailed, recipientMailed, mailed: senderMailed || recipientMailed });
  } catch (error) {
    return toErrorResponse(error);
  }
}
