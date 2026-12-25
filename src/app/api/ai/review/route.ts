import { NextResponse } from "next/server";
import { getAddress } from "viem";
import { z } from "zod";
import { completeJson } from "@/lib/ai";
import { assertSignature } from "@/lib/auth";
import { evidenceWithPages, type ExaSource } from "@/lib/exa";
import { readPact } from "@/lib/chain";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const bodySchema = z.object({
  pactId: z.number().int().nonnegative(),
  escrow: z.string().trim().min(1),
  index: z.number().int().nonnegative(),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

const modelSchema = z.object({
  summary: z.string().min(1),
  question: z.string().min(1).default("Was this milestone delivered?"),
  verdict: z.enum(["pass", "gaps", "fail"]),
  checklist: z
    .array(z.object({ item: z.string(), met: z.boolean(), note: z.string().default("") }))
    .max(12),
  sources: z.array(z.object({ title: z.string(), url: z.string() })).max(5).optional(),
});

const reviewSchema = {
  type: "object",
  properties: {
    summary: { type: "string" },
    question: { type: "string" },
    verdict: { type: "string", enum: ["pass", "gaps", "fail"] },
    checklist: {
      type: "array",
      items: {
        type: "object",
        properties: {
          item: { type: "string" },
          met: { type: "boolean" },
          note: { type: "string" },
        },
        required: ["item", "met"],
      },
    },
  },
  required: ["summary", "question", "verdict", "checklist"],
};

const unavailable = {
  available: false,
  verdict: null,
  question: "Was this milestone delivered?",
  summary: "Automated review is unavailable. Read the evidence and acceptance criteria yourself, then agree if it was delivered.",
  checklist: [],
  sources: [] as ExaSource[],
};

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const signer = await assertSignature("review", body.wallet, body.nonce, { pactId: body.pactId, escrow: body.escrow, index: body.index }, body.signature);
    const chain = await readPact(body.pactId, body.escrow);
    const escrow = chain.escrow.toLowerCase();
    const signerAddress = getAddress(signer);
    if (signerAddress !== chain.client && signerAddress !== chain.freelancer) {
      throw new Error("Only the client or freelancer can request a review");
    }

    const milestone = await prisma.milestoneRecord.findUnique({
      where: { escrow_pactId_index: { escrow, pactId: body.pactId, index: body.index } },
    });
    if (!milestone?.evidenceText) throw new Error("Submit evidence before requesting a review");

    const pages = await evidenceWithPages(milestone.evidenceText);
    const model = await completeJson(
      "You review submitted work against acceptance criteria. Use pass only when the evidence covers the criteria. The question asks the client, in one sentence, whether this milestone was delivered. Do not say that payment has been released.",
      `Acceptance criteria:\n${milestone.criteria}\n\nEvidence:\n${pages.text}`,
      reviewSchema,
    );

    if (!model) {
      const review = { ...unavailable, sources: pages.sources };
      if (pages.sources.length > 0) {
        await prisma.milestoneRecord.update({
          where: { escrow_pactId_index: { escrow, pactId: body.pactId, index: body.index } },
          data: { aiReview: JSON.stringify(review) },
        });
      }
      return NextResponse.json(review);
    }

    const review = { available: true, ...modelSchema.parse(model), sources: pages.sources };
    await prisma.milestoneRecord.update({
      where: { escrow_pactId_index: { escrow, pactId: body.pactId, index: body.index } },
      data: { aiReview: JSON.stringify(review) },
    });
    return NextResponse.json(review);
  } catch (error) {
    return toErrorResponse(error);
  }
}
