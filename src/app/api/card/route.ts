import { NextResponse } from "next/server";
import { cardFor } from "@/lib/card";
import { toErrorResponse } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
    const card = await cardFor(wallet);
    if (!card) return NextResponse.json({ card: null });
    return NextResponse.json({ card });
  } catch (error) {
    return toErrorResponse(error);
  }
}
