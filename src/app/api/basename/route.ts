import { isAddress } from "viem";
import { NextResponse } from "next/server";
import { resolveRecipient, reverseBasename, reverseBasenames } from "@/lib/basename";
import { looksLikeRecipient } from "@/lib/basename-input";
import { jsonError, toErrorResponse } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const name = params.get("name")?.trim() ?? "";
    const wallet = params.get("wallet")?.trim() ?? "";
    const wallets = params.get("wallets")?.trim() ?? "";

    if (name) {
      if (!looksLikeRecipient(name)) return jsonError("Enter a wallet or a Basename.", 400);
      const resolved = await resolveRecipient(name);
      return NextResponse.json({
        input: resolved.input,
        address: resolved.address,
        name: resolved.name,
        network: resolved.network,
      });
    }

    if (wallets) {
      const list = wallets.split(",").map((item) => item.trim()).filter(Boolean);
      return NextResponse.json({ names: await reverseBasenames(list) });
    }

    if (!isAddress(wallet)) return jsonError("Enter a wallet address.", 400);
    return NextResponse.json({ wallet, name: await reverseBasename(wallet) });
  } catch (error) {
    return toErrorResponse(error);
  }
}
