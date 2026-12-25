import { NextResponse } from "next/server";
import { getAddress, isAddress } from "viem";
import { z } from "zod";
import { assertSignature } from "@/lib/auth";
import { readPact } from "@/lib/chain";
import { pactHref } from "@/lib/config";
import { toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { isEmail } from "@/lib/format";
import { originFrom, sendMail } from "@/lib/mail";
import { termsHashOf } from "@/lib/terms";
import { formatUsdc } from "@/lib/usdc";

const milestoneSchema = z.object({
  index: z.number().int().nonnegative(),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000),
  criteria: z.string().trim().min(1).max(2000),
  amount: z.string().regex(/^\d+$/, "Amount must be a base-unit integer"),
});

const nameField = z.string().trim().max(80).default("");
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .default("")
  .refine(isEmail, "Enter a valid email");

const bodySchema = z.object({
  pactId: z.number().int().nonnegative(),
  escrow: z.string().trim().min(1),
  title: z.string().trim().min(1).max(140),
  summary: z.string().trim().max(2000),
  clientName: nameField,
  clientEmail: emailField,
  freelancerName: nameField,
  freelancerEmail: emailField,
  milestones: z.array(milestoneSchema).min(1).max(10),
  wallet: z.string(),
  nonce: z.number().int(),
  signature: z.string(),
});

export async function GET(request: Request) {
  const wallet = new URL(request.url).searchParams.get("wallet")?.toLowerCase();
  if (!wallet || !isAddress(wallet)) {
    return NextResponse.json({ error: "Wallet is required" }, { status: 400 });
  }
  const pacts = await prisma.pactRecord.findMany({
    where: { OR: [{ client: wallet }, { freelancer: wallet }] },
    include: { milestones: { orderBy: { index: "asc" } } },
    orderBy: { id: "desc" },
  });
  return NextResponse.json({ pacts });
}

export async function POST(request: Request) {
  try {
    const body = bodySchema.parse(await request.json());
    const payload = {
      pactId: body.pactId,
      escrow: body.escrow,
      title: body.title,
      summary: body.summary,
      clientName: body.clientName,
      clientEmail: body.clientEmail,
      freelancerName: body.freelancerName,
      freelancerEmail: body.freelancerEmail,
      milestones: body.milestones,
    };
    const signer = await assertSignature("save-pact", body.wallet, body.nonce, payload, body.signature);
    const chain = await readPact(body.pactId, body.escrow);
    const escrow = chain.escrow.toLowerCase();
    if (getAddress(signer) !== chain.client) throw new Error("Only the client can save this agreement");

    const ordered = [...body.milestones].sort((left, right) => left.index - right.index);
    if (ordered.length !== chain.amounts.length) throw new Error("Milestone count does not match the contract");
    ordered.forEach((milestone, index) => {
      if (milestone.index !== index) throw new Error("Milestone indexes must run from zero");
      if (BigInt(milestone.amount) !== chain.amounts[index]) throw new Error("A milestone amount does not match the contract");
    });

    const termsHash = termsHashOf({ title: body.title, summary: body.summary, milestones: ordered });
    if (termsHash.toLowerCase() !== chain.termsHash.toLowerCase()) {
      throw new Error("Agreement text does not match the hash locked on-chain");
    }

    const client = chain.client.toLowerCase();
    const freelancer = chain.freelancer.toLowerCase();
    const [clientProfile, freelancerProfile] = await Promise.all([
      prisma.profile.findUnique({ where: { wallet: client } }),
      prisma.profile.findUnique({ where: { wallet: freelancer } }),
    ]);
    const names = {
      clientName: body.clientName || clientProfile?.name || "",
      clientEmail: body.clientEmail || clientProfile?.email || "",
      freelancerName: body.freelancerName || freelancerProfile?.name || "",
      freelancerEmail: body.freelancerEmail || freelancerProfile?.email || "",
    };
    await prisma.pactRecord.upsert({
      where: { escrow_id: { escrow, id: body.pactId } },
      create: {
        escrow,
        id: body.pactId,
        client,
        freelancer,
        token: chain.token.toLowerCase(),
        title: body.title,
        summary: body.summary,
        termsHash,
        ...names,
        milestones: { create: ordered.map((milestone) => ({ ...milestone, escrow })) },
      },
      update: {
        title: body.title,
        summary: body.summary,
        termsHash,
        ...names,
        milestones: {
          deleteMany: {},
          create: ordered.map((milestone) => ({ ...milestone, escrow })),
        },
      },
    });

    const link = `${originFrom(request)}${pactHref(body.pactId, escrow)}`;
    const clientLabel = names.clientName || client;
    const freelancerLabel = names.freelancerName || freelancer;
    const locked = formatUsdc(ordered.reduce((sum, milestone) => sum + BigInt(milestone.amount), 0n));
    const [clientMailed, freelancerMailed] = await Promise.all([
      sendMail({
        to: names.clientEmail,
        subject: `You locked ${locked} USDC in ${body.title}`,
        text: `You locked ${locked} USDC in "${body.title}" with ${freelancerLabel}.\n\nOpen ${link}\nConnect ${client} to release a milestone after you agree it was delivered.`,
      }),
      sendMail({
        to: names.freelancerEmail,
        subject: `${locked} USDC was locked for you on ${body.title}`,
        text: `${clientLabel} locked ${locked} USDC in "${body.title}" for you.\n\nOpen ${link}\nConnect ${freelancer} to submit evidence. The email is a notice. The wallet is what acts.`,
      }),
    ]);
    const mailed = clientMailed || freelancerMailed;

    return NextResponse.json({ ok: true, pactId: body.pactId, mailed });
  } catch (error) {
    return toErrorResponse(error);
  }
}
