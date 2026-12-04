export function shortAddress(value: string): string {
  if (value.length < 10) return value;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export function partyLine(name: string | null | undefined, address: string): string {
  const clean = name?.trim();
  if (!clean) return shortAddress(address);
  return `${clean} · ${shortAddress(address)}`;
}

export function isEmail(value: string): boolean {
  return value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function sameAddress(left?: string | null, right?: string | null): boolean {
  if (!left || !right) return false;
  return left.toLowerCase() === right.toLowerCase();
}
