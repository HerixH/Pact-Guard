export function partyOpen(statuses: ReadonlyArray<bigint | number> | undefined, role: "client" | "freelancer"): boolean {
  if (!statuses) return false;
  const waiting = role === "freelancer" ? 1 : 2;
  return statuses.some((status) => Number(status) === waiting);
}

export function duty(status: number, isClient: boolean, isFreelancer: boolean, timeouts = false): string | null {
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
    if (isClient) return "You cannot release or refund. When the timer ends, the USDC returns to your wallet.";
    if (isFreelancer) return "You cannot submit. When the timer ends, the USDC returns to the client.";
    return "This milestone is frozen. When the timer ends, the USDC returns to the client.";
  }
  if (timeouts && status === 1) return "Waiting for the freelancer. If there is no response for 3 hours, the USDC returns to the client.";
  if (timeouts && status === 2) return "Waiting for the client. If there is no response for 3 hours, the USDC returns to the client.";
  return null;
}
