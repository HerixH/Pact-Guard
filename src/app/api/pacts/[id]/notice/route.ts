import { decodeEventLog, isHash } from "viem";
import { z } from "zod";
import { pactEscrowAbi } from "@/lib/abi";
import { assertSignature } from "@/lib/auth";
import { readPact, serverClient } from "@/lib/chain";
import { serverEscrowAddress } from "@/lib/config-server";
import { toErrorResponse } from "@/lib/http";
import { originFrom, sendMail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const declinedSchema = z.object({
  kind: z.literal("declined"),
  index: z.number().int().nonnegative(),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

const releasedSchema = z.object({
  kind: z.literal("released"),
  index: z.number().int().nonnegative(),
  txHash: z.string().refine((value) => isHash(value), "Missing transaction"),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const pactId = Number(id);
    if (!Number.isInteger(pactId) || pactId < 0) throw new Error("Invalid pact id");
    const json = await request.json();
    const pact = await prisma.pactRecord.findUnique({ where: { id: pactId } });
    if (!pact) throw new Error("Save the agreement text before sending a notice");
    const chain = await readPact(pactId);
    const link = `${originFrom(request)}/app/pacts/${pactId}`;
    const who = pact.clientName.trim() || "The client";

    if (json.kind === "declined") {
      const body = declinedSchema.parse(json);
      const payload = { pactId, index: body.index };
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

    const body = releasedSchema.parse(json);
    const receipt = await serverClient().getTransactionReceipt({ hash: body.txHash });
    if (receipt.status !== "success") throw new Error("The release transaction did not succeed");
    const escrow = serverEscrowAddress().toLowerCase();
    const matched = receipt.logs.some((log) => {
      if (log.address.toLowerCase() !== escrow) return false;
      try {
        const decoded = decodeEventLog({ abi: pactEscrowAbi, data: log.data, topics: log.topics });
        return (
          decoded.eventName === "MilestoneReleased" &&
          decoded.args.pactId === BigInt(pactId) &&
          decoded.args.index === BigInt(body.index)
        );
      } catch {
        return false;
      }
    });
    if (!matched) throw new Error("That transaction did not release this milestone");
    const mailed = await sendMail({
      to: pact.freelancerEmail,
      subject: `Payment released on ${pact.title}`,
      text: `${who} agreed milestone ${body.index + 1} of "${pact.title}" was delivered. The contract released that payment.\n\nOpen ${link}`,
    });
    return NextResponse.json({ ok: true, mailed });
  } catch (error) {
    return toErrorResponse(error);
  }
}
