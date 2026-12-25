import { getAddress, type Address, type Hex } from "viem";
import { normalizeSignature, pactMessage, payloadHash } from "@/lib/signature";

export async function signedBody(
  signMessageAsync: (args: { message: string }) => Promise<Hex>,
  action: string,
  wallet: Address,
  payload: unknown,
) {
  const nonce = Date.now();
  const message = pactMessage(action, getAddress(wallet), nonce, payloadHash(payload));
  const signature = normalizeSignature(await signMessageAsync({ message }));
  if (!signature) throw new Error("The wallet did not return a signature");
  return { wallet, nonce, signature };
}
