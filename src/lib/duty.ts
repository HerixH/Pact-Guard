export function partyOpen(
  statuses: ReadonlyArray<bigint | number> | undefined,
  role: "client" | "freelancer",
  canResubmit = false,
): boolean {
  if (!statuses) return false;
  if (role === "freelancer") {
    return statuses.some((status) => Number(status) === 1 || (canResubmit && Number(status) === 5));
  }
  return statuses.some((status) => Number(status) === 2);
}

export function duty(
  status: number,
  isClient: boolean,
  isFreelancer: boolean,
  timeouts = false,
  canResubmit = false,
): string | null {
  if (isFreelancer && status === 1) {
    return timeouts
      ? "Submit evidence for this milestone. If there is no response for 3 hours, the USDC returns to the client."
      : "Submit evidence for this milestone.";
  }
  if (isClient && status === 2) {
    return timeouts
      ? "PactGuard is asking if this was delivered. Agree to release payment. If there is no response for 3 hours, the USDC returns to the client."
      : "PactGuard is asking if this was delivered. Agree to release payment.";
  }
  if (isClient && status === 1) {
    return timeouts
      ? "Waiting for the freelancer to deliver. If there is no response for 3 hours, the USDC returns to the client."
      : "Waiting for the freelancer to deliver.";
  }
  if (isFreelancer && status === 2) {
    return timeouts
      ? "Waiting for the client to release payment. If there is no response for 3 hours, the USDC returns to the client."
      : "Waiting for the client to release payment.";
  }
  if (status === 5) {
    if (!timeouts) return "This milestone is frozen on the earlier escrow. That contract cannot return the USDC after a dispute.";
    if (isClient) {
      return canResubmit
        ? "The freelancer can fix the work and resubmit before the timer ends. You cannot release or refund until then."
        : "You cannot release or refund. When the timer ends, the USDC returns to your wallet.";
    }
    if (isFreelancer) {
      return canResubmit
        ? "Fix the work and resubmit evidence before the timer ends. If nobody acts, the USDC returns to the client."
        : "You cannot submit. When the timer ends, the USDC returns to the client.";
    }
    return "This milestone is frozen. When the timer ends, the USDC returns to the client.";
  }
  if (timeouts && status === 1) return "Waiting for the freelancer. If there is no response for 3 hours, the USDC returns to the client.";
  if (timeouts && status === 2) return "Waiting for the client. If there is no response for 3 hours, the USDC returns to the client.";
  return null;
}
