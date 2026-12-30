import { NextResponse } from "next/server";
import { resolveRecipient } from "@/lib/basename";
import { looksLikeRecipient } from "@/lib/basename-input";
import { cardFor } from "@/lib/card";
import { jsonError, toErrorResponse } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const wallet = new URL(request.url).searchParams.get("wallet")?.trim() ?? "";
    if (!looksLikeRecipient(wallet)) return jsonError("Enter a wallet or a Basename.", 400);
    const resolved = await resolveRecipient(wallet);
    const card = await cardFor(resolved.address);
    if (!card) return NextResponse.json({ card: null });
    return NextResponse.json({ card });
  } catch (error) {
    return toErrorResponse(error);
  }
}
