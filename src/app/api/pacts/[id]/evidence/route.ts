import { NextResponse } from "next/server";
import { getAddress } from "viem";
import { z } from "zod";
import { assertSignature } from "@/lib/auth";
import { readPact } from "@/lib/chain";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { originFrom, sendMail } from "@/lib/mail";
import { evidenceHashOf } from "@/lib/terms";

const bodySchema = z.object({
  index: z.number().int().nonnegative(),
  evidenceText: z.string().trim().min(1).max(8000),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const pactId = Number(id);
    if (!Number.isInteger(pactId) || pactId < 0) throw new Error("Invalid pact id");
    const body = bodySchema.parse(await request.json());
    const payload = { pactId, index: body.index, evidenceText: body.evidenceText };
    const signer = await assertSignature("save-evidence", body.wallet, body.nonce, payload, body.signature);
    const chain = await readPact(pactId);
    if (getAddress(signer) !== chain.freelancer) throw new Error("Only the freelancer can submit evidence");
    if (body.index >= chain.statuses.length) throw new Error("Unknown milestone");
    if (Number(chain.statuses[body.index]) !== 1) throw new Error("Evidence can only be saved before the milestone is submitted");

    const pact = await prisma.pactRecord.findUnique({ where: { id: pactId } });
    if (!pact) throw new Error("Save the agreement text before submitting evidence");

    const evidenceHash = evidenceHashOf(body.evidenceText);
    await prisma.milestoneRecord.update({
      where: { pactId_index: { pactId, index: body.index } },
      data: { evidenceText: body.evidenceText, evidenceHash },
    });
    const milestone = await prisma.milestoneRecord.findUnique({ where: { pactId_index: { pactId, index: body.index } } });
    const who = pact.freelancerName.trim() || "The freelancer";
    const link = `${originFrom(request)}/app/pacts/${pactId}`;
    const mailed = await sendMail({
      to: pact.clientEmail,
      subject: `Evidence submitted on ${pact.title}`,
      text: `${who} submitted milestone ${body.index + 1}${milestone?.title ? `, ${milestone.title}` : ""}, on "${pact.title}".\n\nOpen ${link}\nPactGuard will ask if it was delivered. Agreeing releases that milestone from your wallet.`,
    });
    return NextResponse.json({ ok: true, evidenceHash, mailed });
  } catch (error) {
    return toErrorResponse(error);
  }
}
