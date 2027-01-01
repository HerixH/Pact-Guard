export const products = [
  {
    name: "PactGuard Escrow",
    detail: "Freelancer and client protection",
    available: true,
    href: "/app",
  },
  {
    name: "PactGuard Pay",
    detail: "Send or request testnet USDC from a wallet",
    available: true,
    href: "/pay",
  },
  {
    name: "PactGuard Verify",
    detail: "Check a deliverable against the criteria",
    available: true,
    href: "/verify",
  },
  {
    name: "PactGuard Risk",
    detail: "Read a wallet or a transaction before you pay",
    available: true,
    href: "/risk",
  },
  {
    name: "PactGuard Reputation",
    detail: "A public record of completed releases",
    available: true,
    href: "/reputation",
  },
  {
    name: "PactGuard Card",
    detail: "Your connected wallet card, with a QR that opens Pay for that wallet",
    available: true,
    href: "/card",
  },
  {
    name: "PactGuard API",
    detail: "Call escrow, pay, verify, risk, and reputation from your product",
    available: true,
    href: "/api",
  },
] as const;

export const flow = [
  { step: "01", title: "Agreement", detail: "The client describes the work" },
  { step: "02", title: "Structure", detail: "AI breaks the deal into milestones" },
  { step: "03", title: "Milestones", detail: "Each milestone has an acceptance test" },
  { step: "04", title: "Lock", detail: "Testnet USDC is locked in escrow" },
  { step: "05", title: "Submit", detail: "The freelancer delivers evidence" },
  { step: "06", title: "Ask", detail: "PactGuard asks if the work was delivered" },
  { step: "07", title: "Agree", detail: "The client agrees, and the wallet releases" },
  { step: "08", title: "Release", detail: "The contract pays that milestone" },
  { step: "09", title: "Reputation", detail: "Completed volume is recorded on-chain" },
] as const;
