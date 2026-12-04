import { NextResponse } from "next/server";
import { getAddress, isAddress } from "viem";
import { z } from "zod";
import { assertSignature } from "@/lib/auth";
import { isEmail } from "@/lib/format";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const bodySchema = z.object({
  name: z.string().trim().max(80).default(""),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .default("")
    .refine(isEmail, "Enter a valid email"),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

export async function GET(request: Request) {
  const wallet = new URL(request.url).searchParams.get("wallet")?.toLowerCase();
  if (!wallet || !isAddress(wallet)) {
    return NextResponse.json({ error: "Wallet is required" }, { status: 400 });
  }
  const profile = await prisma.profile.findUnique({ where: { wallet } });
  return NextResponse.json({ profile });
}

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    if (!body.name && !body.email) throw new Error("Add a name or an email");
    const payload = { name: body.name, email: body.email };
    const signer = await assertSignature("save-profile", body.wallet, body.nonce, payload, body.signature);
    const wallet = getAddress(signer).toLowerCase();
    const profile = await prisma.profile.upsert({
      where: { wallet },
      create: { wallet, name: body.name, email: body.email },
      update: { name: body.name, email: body.email },
    });
    return NextResponse.json({ profile });
  } catch (error) {
    return toErrorResponse(error);
  }
}
