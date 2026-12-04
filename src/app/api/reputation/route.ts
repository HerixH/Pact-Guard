import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/http";
import { reputationFor } from "@/lib/reputation";

export async function GET(request: Request) {
  try {
    const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
    const card = await reputationFor(wallet);
    if (!card) return NextResponse.json({ card: null });
    return NextResponse.json({ card });
  } catch (error) {
    return toErrorResponse(error);
  }
}
