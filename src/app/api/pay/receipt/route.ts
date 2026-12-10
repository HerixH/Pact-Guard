import { getAddress, isAddress, isHash } from "viem";
import { z } from "zod";
import { chosenEmail, contactFor, partyLabel } from "@/lib/contacts";
import { toErrorResponse } from "@/lib/http";
import { originFrom, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { formatUsdc } from "@/lib/usdc";
import { NextResponse } from "next/server";

const bodySchema = z.object({
  txHash: z.string().refine((value) => isHash(value), "Missing transaction"),
  wallet: z.string().refine((value) => isAddress(value), "Connect a wallet"),
});

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const payment = await prisma.paymentRecord.findUnique({ where: { txHash: body.txHash.toLowerCase() } });
    if (!payment) throw new Error("That receipt is not saved yet. Open it from Pay after the transfer confirms.");
    const wallet = getAddress(body.wallet).toLowerCase();
    if (wallet !== payment.sender && wallet !== payment.recipient) {
      throw new Error("Only the sender or the recipient can email this receipt.");
    }

    const [senderContact, recipientContact] = await Promise.all([
      contactFor(payment.sender),
      contactFor(payment.recipient),
    ]);
    const senderEmail = chosenEmail("", senderContact.email);
    const recipientEmail = chosenEmail("", recipientContact.email);
    const amount = formatUsdc(BigInt(payment.amount));
    const noteLine = payment.note ? `\n\nNote: ${payment.note}` : "";
    const origin = originFrom(request);
    const txLink = `${origin}/tx/${payment.txHash}`;
    const [senderMailed, recipientMailed] = await Promise.all([
      sendMail({
        to: senderEmail,
        subject: `Receipt: you sent ${amount} USDC`,
        text: `Receipt for ${amount} USDC sent to ${partyLabel(recipientContact.name, payment.recipient)}.${noteLine}\n\nTransaction hash: ${payment.txHash}\n${txLink}`,
      }),
      sendMail({
        to: recipientEmail,
        subject: `Receipt: you received ${amount} USDC`,
        text: `Receipt for ${amount} USDC from ${partyLabel(senderContact.name, payment.sender)}.${noteLine}\n\nTransaction hash: ${payment.txHash}\n${txLink}`,
      }),
    ]);
    if (!senderMailed && !recipientMailed) {
      throw new Error("No email is on file for this receipt, or mail is not configured for this deployment.");
    }
    const detail =
      senderMailed && recipientMailed
        ? "Receipt emailed to you and the other party."
        : "Receipt emailed to the address on file.";
    return NextResponse.json({ ok: true, detail, senderMailed, recipientMailed });
  } catch (error) {
    return toErrorResponse(error);
  }
}
