const PAGE_NAMES: Record<string, string> = {
  "/": "Home",
  "/app": "Escrow",
  "/app/new": "New pact",
  "/pay": "Pay",
  "/verify": "Verify",
  "/risk": "Risk",
  "/reputation": "Reputation",
  "/card": "Card",
  "/api": "API",
  "/api/docs": "API docs",
  "/about": "About",
  "/privacy": "Privacy",
  "/terms": "Terms",
  "/status": "Status",
};

export function pageName(path: string): string {
  if (PAGE_NAMES[path]) return PAGE_NAMES[path];
  if (path.startsWith("/app/pacts/")) return "Pact";
  if (path.startsWith("/tx/")) return "Transaction";
  return path;
}

export function clickName(label: string): string {
  const cleaned = label.replace(/\s+/g, " ").trim();
  if (cleaned === "ConnectConnect wallet") return "Connect wallet";
  return cleaned;
}

export function rangeName(range: "24h" | "7d" | "all"): string {
  if (range === "24h") return "Last 24 hours";
  if (range === "7d") return "Last 7 days";
  return "All time";
}
