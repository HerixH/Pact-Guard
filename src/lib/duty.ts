export function partyOpen(statuses: ReadonlyArray<bigint | number> | undefined, role: "client" | "freelancer"): boolean {
  if (!statuses) return false;
  const waiting = role === "freelancer" ? 1 : 2;
  return statuses.some((status) => Number(status) === waiting);
}

export function duty(status: number, isClient: boolean, isFreelancer: boolean): string | null {
  if (isFreelancer && status === 1) return "Submit evidence for this milestone.";
  if (isClient && status === 2) return "PactGuard is asking if this was delivered. Agree to release payment.";
  if (isClient && status === 1) return "Waiting for the freelancer to deliver.";
  if (isFreelancer && status === 2) return "Waiting for the client to release payment.";
  if ((isClient || isFreelancer) && status === 5) return "This milestone is frozen. v0.1 has no arbitrator.";
  return null;
}
