import { Prisma } from "@prisma/client";
import { getAddress, isAddress, type Address, type Hex } from "viem";
import { serverClient } from "@/lib/chain";
import { prisma } from "@/lib/prisma";
import { pactMessage, payloadHash, SIGNATURE_TTL_MS } from "@/lib/signature";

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
  if (!/^0x[0-9a-fA-F]+$/.test(signature)) throw new AuthError("Missing signature");

  const drift = Date.now() - nonce;
  if (drift > SIGNATURE_TTL_MS || drift < -60_000) throw new AuthError("Signature expired. Sign again.");

  const address = getAddress(wallet);
  const message = pactMessage(action, address, nonce, payloadHash(payload));
  let valid = false;
  try {
    valid = await serverClient().verifyMessage({ address, message, signature: signature as Hex });
  } catch {
    throw new AuthError("Could not verify the wallet signature");
  }
  if (!valid) throw new AuthError("Invalid signature");

  try {
    await prisma.usedSignature.create({ data: { signature: signature.toLowerCase() } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new AuthError("Signature already used");
    }
    throw error;
  }

  return address;
}
