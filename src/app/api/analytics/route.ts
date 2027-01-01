import { NextResponse } from "next/server";
import { isAddress } from "viem";
import { z } from "zod";
import { cleanLabel, cleanPath, cleanVisitorId } from "@/lib/analytics";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const bodySchema = z.object({
  kind: z.enum(["page_view", "click"]),
  path: z.string(),
  label: z.string().optional().default(""),
  visitorId: z.string(),
  wallet: z.string().optional().default(""),
});

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const visitorId = cleanVisitorId(body.visitorId);
    if (!visitorId) throw new Error("Missing visitor");
    const path = cleanPath(body.path);
    if (path === "/stats" || path.startsWith("/api/")) return NextResponse.json({ ok: true });
    const wallet = body.wallet && isAddress(body.wallet) ? body.wallet.toLowerCase() : "";
    await prisma.analyticsEvent.create({
      data: {
        kind: body.kind,
        path,
        label: body.kind === "click" ? cleanLabel(body.label) : "",
        visitorId,
        wallet,
      },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
