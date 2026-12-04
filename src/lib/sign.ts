import { getAddress, type Address, type Hex } from "viem";
import { pactMessage, payloadHash } from "@/lib/signature";

export async function signedBody(
  signMessageAsync: (args: { message: string }) => Promise<Hex>,
  action: string,
  wallet: Address,
  payload: unknown,
) {
  const nonce = Date.now();
  const message = pactMessage(action, getAddress(wallet), nonce, payloadHash(payload));
  const signature = await signMessageAsync({ message });
  return { wallet, nonce, signature };
}
