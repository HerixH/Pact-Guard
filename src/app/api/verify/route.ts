import { getAddress, isAddress } from "viem";
import { z } from "zod";
import { completeJson } from "@/lib/ai";
import { assertSignature } from "@/lib/auth";
import { evidenceWithPages, type ExaSource } from "@/lib/exa";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

const bodySchema = z.object({
  title: z.string().max(120).default(""),
  criteria: z.string().trim().min(8, "Describe what done looks like").max(4000),
  evidence: z.string().trim().min(8, "Paste what was delivered").max(8000),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

const modelSchema = z.object({
  summary: z.string().min(1),
  question: z.string().min(1).default("Does this evidence meet the criteria?"),
  verdict: z.enum(["pass", "gaps", "fail"]),
  checklist: z.array(z.object({ item: z.string(), met: z.boolean(), note: z.string().default("") })).max(12),
  sources: z.array(z.object({ title: z.string(), url: z.string() })).max(5).optional(),
});

const unavailable = {
  available: false,
  verdict: null,
  question: "Does this evidence meet the criteria?",
  summary: "Automated review is unavailable. Read the evidence against the criteria yourself.",
  checklist: [] as { item: string; met: boolean; note: string }[],
  sources: [] as ExaSource[],
};

export async function GET(request: Request) {
  const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
  if (!isAddress(wallet)) return NextResponse.json({ verifications: [] });
  const verifications = await prisma.verificationRecord.findMany({
    where: { wallet: getAddress(wallet).toLowerCase() },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return NextResponse.json({
    verifications: verifications.map((record) => ({
      ...record,
      review: JSON.parse(record.review) as unknown,
    })),
  });
}

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const payload = { title: body.title.trim(), criteria: body.criteria, evidence: body.evidence };
    const signer = await assertSignature("verify", body.wallet, body.nonce, payload, body.signature);

    const pages = await evidenceWithPages(payload.evidence);
    const model = await completeJson(
      "You verify submitted work against acceptance criteria. Use pass only when the evidence covers the criteria. The question asks, in one sentence, whether the work meets the criteria. Do not say that payment has been released.",
      `Title: ${payload.title || "Untitled deliverable"}\n\nAcceptance criteria:\n${payload.criteria}\n\nEvidence:\n${pages.text}`,
      {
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
      },
    );

    const review = model ? { available: true, ...modelSchema.parse(model), sources: pages.sources } : { ...unavailable, sources: pages.sources };
    const record = await prisma.verificationRecord.create({
      data: {
        wallet: signer.toLowerCase(),
        title: payload.title,
        criteria: payload.criteria,
        evidence: payload.evidence,
        review: JSON.stringify(review),
      },
    });
    return NextResponse.json({ ok: true, verification: { ...record, review } });
  } catch (error) {
    return toErrorResponse(error);
  }
}
