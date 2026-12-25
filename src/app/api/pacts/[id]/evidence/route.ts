import { NextResponse } from "next/server";
import { getAddress } from "viem";
import { z } from "zod";
import { assertSignature } from "@/lib/auth";
import { readPact } from "@/lib/chain";
import { escrowCanResubmit, pactHref } from "@/lib/config";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { originFrom, sendMail } from "@/lib/mail";
import { evidenceHashOf } from "@/lib/terms";

const bodySchema = z.object({
  index: z.number().int().nonnegative(),
  evidenceText: z.string().trim().min(1).max(8000),
  escrow: z.string().trim().min(1),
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
    const payload = { pactId, escrow: body.escrow, index: body.index, evidenceText: body.evidenceText };
    const signer = await assertSignature("save-evidence", body.wallet, body.nonce, payload, body.signature);
    const chain = await readPact(pactId, body.escrow);
    const escrow = chain.escrow.toLowerCase();
    if (getAddress(signer) !== chain.freelancer) throw new Error("Only the freelancer can submit evidence");
    if (body.index >= chain.statuses.length) throw new Error("Unknown milestone");
    const status = Number(chain.statuses[body.index]);
    const disputedFix = status === 5 && escrowCanResubmit(chain.escrow);
    if (status !== 1 && !disputedFix) throw new Error("Evidence can only be saved before the milestone is submitted, or while a dispute is still open");

    const pact = await prisma.pactRecord.findUnique({ where: { escrow_id: { escrow, id: pactId } } });
    if (!pact) throw new Error("Save the agreement text before submitting evidence");

    const evidenceHash = evidenceHashOf(body.evidenceText);
    await prisma.milestoneRecord.update({
      where: { escrow_pactId_index: { escrow, pactId, index: body.index } },
      data: { evidenceText: body.evidenceText, evidenceHash },
    });
    const milestone = await prisma.milestoneRecord.findUnique({ where: { escrow_pactId_index: { escrow, pactId, index: body.index } } });
    const who = pact.freelancerName.trim() || "The freelancer";
    const link = `${originFrom(request)}${pactHref(pactId, escrow)}`;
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
