export function parseUsdc(input: string): bigint {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(trimmed)) {
    throw new Error("Enter a USDC amount with up to 6 decimals");
  }
  const [whole, frac = ""] = trimmed.split(".");
  const base = BigInt(whole) * 1_000_000n + BigInt((frac + "000000").slice(0, 6));
  if (base <= 0n) throw new Error("Amount must be greater than zero");
  return base;
}

export function formatUsdc(amount: bigint): string {
  const negative = amount < 0n;
  const value = negative ? -amount : amount;
  const whole = value / 1_000_000n;
  const fraction = (value % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  const text = fraction ? `${whole.toString()}.${fraction}` : whole.toString();
  return negative ? `-${text}` : text;
}

export function fitAmounts(raw: number[], budget: bigint): bigint[] {
  if (raw.length === 0) throw new Error("At least one milestone is required");
  const count = BigInt(raw.length);
  const weights = raw.map((value) => {
    if (!Number.isFinite(value) || value <= 0) return 0n;
    return BigInt(Math.round(value * 1_000_000));
  });
  const weightSum = weights.reduce((total, weight) => total + weight, 0n);

  const even = () => {
    const each = budget / count;
    const amounts = Array.from({ length: raw.length }, () => each);
    amounts[amounts.length - 1] = budget - each * (count - 1n);
    if (amounts.some((amount) => amount <= 0n)) {
      throw new Error("Budget is too small for this many milestones");
    }
    return amounts;
  };

  if (weightSum === 0n) return even();

  const amounts = weights.map((weight) => (budget * weight) / weightSum);
  const allocated = amounts.reduce((total, amount) => total + amount, 0n);
  amounts[amounts.length - 1] += budget - allocated;
  if (amounts.some((amount) => amount <= 0n)) return even();
  return amounts;
}
