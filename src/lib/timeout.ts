export const DISPUTE_WINDOW = 2 * 60 * 60;
export const RESPONSE_WINDOW = 3 * 60 * 60;

export function timeoutDeadline(status: number, waitingSince: bigint | number, disputeWindow: bigint | number, responseWindow: bigint | number): number | null {
  const started = Number(waitingSince);
  if (!started) return null;
  if (status === 5) return started + Number(disputeWindow);
  if (status === 1 || status === 2) return started + Number(responseWindow);
  return null;
}

export function timeoutLabel(deadline: number, nowSeconds: number): string {
  const left = deadline - nowSeconds;
  if (left <= 0) return "The waiting time has ended. The USDC can return to the client.";
  const hours = Math.floor(left / 3600);
  const minutes = Math.floor((left % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m left before the USDC can return to the client.`;
  return `${Math.max(minutes, 1)}m left before the USDC can return to the client.`;
}

export function timerFace(deadline: number, nowSeconds: number): string {
  const left = Math.max(0, deadline - nowSeconds);
  const hours = Math.floor(left / 3600);
  const minutes = Math.floor((left % 3600) / 60);
  const seconds = left % 60;
  return [hours, minutes, seconds].map((part) => part.toString().padStart(2, "0")).join(":");
}

export function timerKind(status: number): string {
  return status === 5 ? "Dispute timer" : "Response timer";
}
