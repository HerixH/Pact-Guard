export const products = [
  {
    name: "PactGuard Escrow",
    detail: "Freelancer and client protection",
    available: true,
  },
  {
    name: "PactGuard Pay",
    detail: "Stablecoin payments",
    available: false,
  },
  {
    name: "PactGuard Verify",
    detail: "AI-powered deliverable verification",
    available: false,
  },
  {
    name: "PactGuard Risk",
    detail: "Transaction and wallet risk analysis",
    available: false,
  },
  {
    name: "PactGuard Reputation",
    detail: "Portable on-chain reputation",
    available: false,
  },
  {
    name: "PactGuard API",
    detail: "Escrow inside your own platform",
    available: false,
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
