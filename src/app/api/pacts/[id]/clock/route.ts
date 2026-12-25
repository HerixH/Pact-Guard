import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/http";
import { readPactClock } from "@/lib/pact-clock";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const pactId = Number(id);
    if (!Number.isInteger(pactId) || pactId < 0) {
      return NextResponse.json({ error: "Invalid pact id" }, { status: 400 });
    }
    const escrow = new URL(request.url).searchParams.get("escrow");
    return NextResponse.json(await readPactClock(pactId, escrow));
  } catch (error) {
    return toErrorResponse(error);
  }
}
