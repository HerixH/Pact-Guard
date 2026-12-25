import { decodeEventLog, isHash } from "viem";
import { z } from "zod";
import { pactEscrowAbi } from "@/lib/abi";
import { assertSignature } from "@/lib/auth";
import { readPact, serverClient } from "@/lib/chain";
import { pactHref } from "@/lib/config";
import { toErrorResponse } from "@/lib/http";
import { partyLabel } from "@/lib/contacts";
import { originFrom, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { formatUsdc } from "@/lib/usdc";
import { NextResponse } from "next/server";

const declinedSchema = z.object({
  kind: z.literal("declined"),
  index: z.number().int().nonnegative(),
  escrow: z.string().trim().min(1),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

const movedSchema = z.object({
  kind: z.enum(["released", "refunded", "reclaimed"]),
  index: z.number().int().nonnegative(),
  escrow: z.string().trim().min(1),
  txHash: z.string().refine((value) => isHash(value), "Missing transaction"),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const pactId = Number(id);
    if (!Number.isInteger(pactId) || pactId < 0) throw new Error("Invalid pact id");
    const json = await request.json();
    const requestedEscrow = typeof json.escrow === "string" ? json.escrow : "";
    const chain = await readPact(pactId, requestedEscrow);
    const escrow = chain.escrow.toLowerCase();
    const pact = await prisma.pactRecord.findUnique({ where: { escrow_id: { escrow, id: pactId } } });
    if (!pact) throw new Error("Save the agreement text before sending a notice");
    const link = `${originFrom(request)}${pactHref(pactId, escrow)}`;
    const who = pact.clientName.trim() || "The client";

    if (json.kind === "declined") {
      const body = declinedSchema.parse(json);
      const payload = { pactId, escrow: body.escrow, index: body.index };
      const signer = await assertSignature("decline-delivery", body.wallet, body.nonce, payload, body.signature);
      if (signer !== chain.client) throw new Error("Only the client can decline delivery");
      if (body.index >= chain.statuses.length || Number(chain.statuses[body.index]) !== 2) {
        throw new Error("Decline applies to a submitted milestone");
      }
      const mailed = await sendMail({
        to: pact.freelancerEmail,
        subject: `Delivery declined on ${pact.title}`,
        text: `${who} said milestone ${body.index + 1} of "${pact.title}" was not delivered. The funds stay locked.\n\nOpen ${link}\nConnect ${pact.freelancer} to read the pact.`,
      });
      return NextResponse.json({ ok: true, mailed });
    }

    const body = movedSchema.parse(json);
    const receipt = await serverClient().getTransactionReceipt({ hash: body.txHash });
    if (receipt.status !== "success") throw new Error("The payment transaction did not succeed");
    const eventName = body.kind === "released" ? "MilestoneReleased" : "MilestoneRefunded";
    let amount = 0n;
    const matched = receipt.logs.some((log) => {
      if (log.address.toLowerCase() !== escrow) return false;
      try {
        const decoded = decodeEventLog({ abi: pactEscrowAbi, data: log.data, topics: log.topics });
        const same =
          decoded.eventName === eventName &&
          decoded.args.pactId === BigInt(pactId) &&
          decoded.args.index === BigInt(body.index);
        if (same && "amount" in decoded.args) amount = decoded.args.amount;
        return same;
      } catch {
        return false;
      }
    });
    if (!matched) {
      throw new Error(body.kind === "released" ? "That transaction did not release this milestone" : "That transaction did not return this milestone");
    }
    const milestone = await prisma.milestoneRecord.findUnique({ where: { escrow_pactId_index: { escrow, pactId, index: body.index } } });
    const label = milestone?.title ? `milestone ${body.index + 1}, ${milestone.title}` : `milestone ${body.index + 1}`;
    const usdc = formatUsdc(amount);
    const txLink = `${originFrom(request)}/tx/${body.txHash}`;
    const clientLabel = partyLabel(pact.clientName, pact.client);
    const freelancerLabel = partyLabel(pact.freelancerName, pact.freelancer);
    const [clientMailed, freelancerMailed] =
      body.kind === "released"
        ? await Promise.all([
            sendMail({
              to: pact.clientEmail,
              subject: `You released ${usdc} USDC on ${pact.title}`,
              text: `You released ${usdc} USDC for ${label} of "${pact.title}" to ${freelancerLabel}.\n\nTransaction ${txLink}\nOpen ${link}`,
            }),
            sendMail({
              to: pact.freelancerEmail,
              subject: `You received ${usdc} USDC on ${pact.title}`,
              text: `${who} released ${usdc} USDC for ${label} of "${pact.title}". The contract sent that payment to you.\n\nTransaction ${txLink}\nOpen ${link}`,
            }),
          ])
        : body.kind === "reclaimed"
          ? await Promise.all([
              sendMail({
                to: pact.clientEmail,
                subject: `${usdc} USDC returned on ${pact.title}`,
                text: `The waiting time ended for ${label} of "${pact.title}". The contract returned ${usdc} USDC to ${clientLabel}.\n\nTransaction ${txLink}\nOpen ${link}`,
              }),
              sendMail({
                to: pact.freelancerEmail,
                subject: `${usdc} USDC returned on ${pact.title}`,
                text: `The waiting time ended for ${label} of "${pact.title}". The contract returned ${usdc} USDC to the client.\n\nTransaction ${txLink}\nOpen ${link}`,
              }),
            ])
          : await Promise.all([
              sendMail({
                to: pact.clientEmail,
                subject: `You were refunded ${usdc} USDC on ${pact.title}`,
                text: `You refunded ${usdc} USDC for ${label} of "${pact.title}". The contract returned that payment to ${clientLabel}.\n\nTransaction ${txLink}\nOpen ${link}`,
              }),
              sendMail({
                to: pact.freelancerEmail,
                subject: `${usdc} USDC was refunded on ${pact.title}`,
                text: `${who} refunded ${usdc} USDC for ${label} of "${pact.title}". That payment returned to the client.\n\nTransaction ${txLink}\nOpen ${link}`,
              }),
            ]);
    return NextResponse.json({ ok: true, mailed: clientMailed || freelancerMailed, senderMailed: clientMailed, recipientMailed: freelancerMailed });
  } catch (error) {
    return toErrorResponse(error);
  }
}
