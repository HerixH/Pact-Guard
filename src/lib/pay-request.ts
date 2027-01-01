import { getAddress, isAddress } from "viem";
import { looksLikeRecipient } from "@/lib/basename-input";
import { parseUsdc } from "@/lib/usdc";

export function requestRecipient(value: string): string | null {
  const trimmed = value.trim();
  if (isAddress(trimmed, { strict: false })) return getAddress(trimmed);
  if (looksLikeRecipient(trimmed)) return trimmed;
  return null;
}

export type PayRequest = {
  to: string;
  amount: string;
  note: string;
};

export function payRequestPath(request: PayRequest): string {
  const params = new URLSearchParams();
  params.set("to", requestRecipient(request.to) ?? request.to.trim());
  params.set("amount", request.amount.trim());
  const note = request.note.trim().slice(0, 280);
  if (note) params.set("note", note);
  return `/pay?${params.toString()}`;
}

export function payToPath(to: string): string {
  const params = new URLSearchParams();
  params.set("to", requestRecipient(to) ?? to.trim());
  return `/pay?${params.toString()}`;
}

export function readPayTo(params: { get(name: string): string | null }): string | null {
  const to = params.get("to")?.trim() ?? "";
  const amount = params.get("amount")?.trim() ?? "";
  if (!to || amount) return null;
  return requestRecipient(to);
}

export function readPayRequest(params: { get(name: string): string | null }): PayRequest | null {
  const to = params.get("to")?.trim() ?? "";
  const amount = params.get("amount")?.trim() ?? "";
  const note = (params.get("note") ?? "").trim().slice(0, 280);
  if (!to && !amount && !note) return null;
  const recipient = requestRecipient(to);
  if (!recipient) return null;
  try {
    parseUsdc(amount);
  } catch {
    return null;
  }
  return { to: recipient, amount, note };
}

export function payRequestProblem(params: { get(name: string): string | null }): string {
  const to = params.get("to")?.trim() ?? "";
  const amount = params.get("amount")?.trim() ?? "";
  const note = (params.get("note") ?? "").trim();
  if (!to && !amount && !note) return "";
  if (!requestRecipient(to)) return "This payment request needs a wallet or Basename.";
  if (!amount) return "";
  try {
    parseUsdc(amount);
  } catch {
    return "This payment request needs a USDC amount greater than zero.";
  }
  if (note.length > 280) return "This payment request note is longer than 280 characters.";
  return "";
}
