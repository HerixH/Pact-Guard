import { Prisma } from "@prisma/client";
import { getAddress, isAddress, type Address } from "viem";
import { serverClient } from "@/lib/chain";
import { prisma } from "@/lib/prisma";
import { normalizeSignature, pactMessage, payloadHash, signatureCandidates, SIGNATURE_TTL_MS } from "@/lib/signature";

export class AuthError extends Error {}

export async function assertSignature(
  action: string,
  wallet: string,
  nonce: number,
  payload: unknown,
  signature: string,
): Promise<Address> {
  if (!isAddress(wallet)) throw new AuthError("Connect a valid wallet");
  if (!Number.isInteger(nonce)) throw new AuthError("Missing signature nonce");
  const normalized = normalizeSignature(signature);
  if (!normalized) throw new AuthError("Missing signature");

  const drift = Date.now() - nonce;
  if (drift > SIGNATURE_TTL_MS || drift < -60_000) throw new AuthError("Signature expired. Sign again.");

  const address = getAddress(wallet);
  const message = pactMessage(action, address, nonce, payloadHash(payload));
  const client = serverClient();
  let valid = false;
  try {
    for (const candidate of signatureCandidates(normalized)) {
      if (await client.verifyMessage({ address, message, signature: candidate })) {
        valid = true;
        break;
      }
    }
  } catch {
    throw new AuthError("Could not verify the wallet signature");
  }
  if (!valid) throw new AuthError("Invalid signature");

  try {
    await prisma.usedSignature.create({ data: { signature: normalized.toLowerCase() } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AuthError("Signature already used");
    }
    throw error;
  }

  return address;
}
