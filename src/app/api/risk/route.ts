import { getAddress, isAddress } from "viem";
import { z } from "zod";
import { assertSignature } from "@/lib/auth";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { analyzeRisk, type RiskReport } from "@/lib/risk";
import { NextResponse } from "next/server";

const bodySchema = z.object({
  subject: z.string().trim().min(3).max(80),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

export async function GET(request: Request) {
  const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
  if (!isAddress(wallet)) return NextResponse.json({ checks: [] });
  const rows = await prisma.riskRecord.findMany({
    where: { wallet: getAddress(wallet).toLowerCase() },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const checks = rows.map((row) => ({
    id: row.id,
    subject: row.subject,
    report: JSON.parse(row.report) as RiskReport,
    createdAt: row.createdAt,
  }));
  return NextResponse.json({ checks });
}

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const payload = { subject: body.subject };
    const signer = await assertSignature("risk", body.wallet, body.nonce, payload, body.signature);
    const report = await analyzeRisk(body.subject);
    const check = await prisma.riskRecord.create({
      data: {
        wallet: signer.toLowerCase(),
        subject: report.subject,
        report: JSON.stringify(report),
      },
    });
    return NextResponse.json({
      check: { id: check.id, subject: check.subject, report, createdAt: check.createdAt },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
