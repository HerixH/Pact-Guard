import { Prisma } from "@prisma/client";
import { getAddress, isAddress, type Address, type Hex } from "viem";
import { signatureClients } from "@/lib/chain";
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
  const valid = await signatureMatches(address, message, normalized);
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

async function signatureMatches(address: Address, message: string, signature: Hex) {
  const messages = message.includes("\n") ? [message, message.replaceAll("\n", "\r\n")] : [message];
  let checked = false;
  for (const text of messages) {
    for (const client of signatureClients()) {
      for (const candidate of signatureCandidates(signature)) {
        try {
          const valid = await client.verifyMessage({ address, message: text, signature: candidate });
          checked = true;
          if (valid) return true;
        } catch {
          // Try the next chain or signature shape.
        }
      }
    }
  }
  if (!checked) throw new AuthError("Could not verify the wallet signature");
  return false;
}
