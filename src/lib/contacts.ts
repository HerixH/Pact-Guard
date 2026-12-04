import { getAddress } from "viem";
import { isEmail, shortAddress } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export async function contactFor(wallet: string): Promise<{ email: string; name: string }> {
  const address = getAddress(wallet).toLowerCase();
  const [profile, asClient, asFreelancer] = await Promise.all([
    prisma.profile.findUnique({ where: { wallet: address } }),
    prisma.pactRecord.findFirst({
      where: { client: address, clientEmail: { not: "" } },
      orderBy: { id: "desc" },
    }),
    prisma.pactRecord.findFirst({
      where: { freelancer: address, freelancerEmail: { not: "" } },
      orderBy: { id: "desc" },
    }),
  ]);
  return {
    email: profile?.email || asClient?.clientEmail || asFreelancer?.freelancerEmail || "",
    name: profile?.name || asClient?.clientName || asFreelancer?.freelancerName || "",
  };
}

export function chosenEmail(typed: string, stored: string): string {
  for (const value of [typed, stored]) {
    const email = value.trim().toLowerCase();
    if (email && isEmail(email)) return email;
  }
  return "";
}

export function partyLabel(name: string, wallet: string): string {
  const clean = name.trim();
  return clean ? `${clean} · ${shortAddress(wallet)}` : shortAddress(wallet);
}
