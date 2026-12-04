import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const pactId = Number(id);
  if (!Number.isInteger(pactId) || pactId < 0) {
    return NextResponse.json({ error: "Invalid pact id" }, { status: 400 });
  }
  const pact = await prisma.pactRecord.findUnique({
    where: { id: pactId },
    include: { milestones: { orderBy: { index: "asc" } } },
  });
  if (!pact) return NextResponse.json({ error: "Agreement text was not found" }, { status: 404 });
  return NextResponse.json({ pact });
}
