export const pactEscrowAbi = [
  {
    type: "constructor",
    inputs: [{ name: "usdc_", type: "address" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "createAndFund",
    stateMutability: "nonpayable",
    inputs: [
      { name: "freelancer", type: "address" },
      { name: "amounts", type: "uint256[]" },
      { name: "termsHash", type: "bytes32" },
    ],
    outputs: [{ name: "pactId", type: "uint256" }],
  },
  {
    type: "function",
    name: "submit",
    stateMutability: "nonpayable",
    inputs: [
      { name: "pactId", type: "uint256" },
      { name: "index", type: "uint256" },
      { name: "evidenceHash", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "release",
    stateMutability: "nonpayable",
    inputs: [
      { name: "pactId", type: "uint256" },
      { name: "index", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "refund",
    stateMutability: "nonpayable",
    inputs: [
      { name: "pactId", type: "uint256" },
      { name: "index", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "dispute",
    stateMutability: "nonpayable",
    inputs: [
      { name: "pactId", type: "uint256" },
      { name: "index", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "reclaim",
    stateMutability: "nonpayable",
    inputs: [
      { name: "pactId", type: "uint256" },
      { name: "index", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "milestoneClocks",
    stateMutability: "view",
    inputs: [{ name: "pactId", type: "uint256" }],
    outputs: [
      { name: "waitingSince", type: "uint64[]" },
      { name: "disputeWindow", type: "uint64" },
      { name: "responseWindow", type: "uint64" },
    ],
  },
  {
    type: "function",
    name: "getPartyPacts",
    stateMutability: "view",
    inputs: [{ name: "party", type: "address" }],
    outputs: [{ name: "", type: "uint256[]" }],
  },
  {
    type: "function",
    name: "getPact",
    stateMutability: "view",
    inputs: [{ name: "pactId", type: "uint256" }],
    outputs: [
      { name: "client", type: "address" },
      { name: "freelancer", type: "address" },
      { name: "token", type: "address" },
      { name: "termsHash", type: "bytes32" },
      { name: "createdAt", type: "uint64" },
      { name: "amounts", type: "uint256[]" },
      { name: "statuses", type: "uint8[]" },
      { name: "evidenceHashes", type: "bytes32[]" },
    ],
  },
  {
    type: "function",
    name: "releasedCount",
    stateMutability: "view",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "releasedVolume",
    stateMutability: "view",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "usdc",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "nextPactId",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "event",
    name: "PactCreated",
    inputs: [
      { name: "pactId", type: "uint256", indexed: true },
      { name: "client", type: "address", indexed: true },
      { name: "freelancer", type: "address", indexed: true },
      { name: "termsHash", type: "bytes32", indexed: false },
      { name: "total", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "MilestoneSubmitted",
    inputs: [
      { name: "pactId", type: "uint256", indexed: true },
      { name: "index", type: "uint256", indexed: true },
      { name: "evidenceHash", type: "bytes32", indexed: false },
    ],
  },
  {
    type: "event",
    name: "MilestoneReleased",
    inputs: [
      { name: "pactId", type: "uint256", indexed: true },
      { name: "index", type: "uint256", indexed: true },
      { name: "freelancer", type: "address", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "MilestoneRefunded",
    inputs: [
      { name: "pactId", type: "uint256", indexed: true },
      { name: "index", type: "uint256", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "MilestoneDisputed",
    inputs: [
      { name: "pactId", type: "uint256", indexed: true },
      { name: "index", type: "uint256", indexed: true },
      { name: "by", type: "address", indexed: false },
    ],
  },
  { type: "error", name: "BadFreelancer", inputs: [] },
  { type: "error", name: "BadMilestones", inputs: [] },
  { type: "error", name: "ZeroAmount", inputs: [] },
  { type: "error", name: "UnknownPact", inputs: [] },
  { type: "error", name: "NotClient", inputs: [] },
  { type: "error", name: "NotFreelancer", inputs: [] },
  { type: "error", name: "NotParty", inputs: [] },
  { type: "error", name: "BadStatus", inputs: [] },
  { type: "error", name: "EmptyEvidence", inputs: [] },
  { type: "error", name: "TimeoutOpen", inputs: [] },
  { type: "error", name: "ClockClosed", inputs: [] },
] as const;

export const MILESTONE_STATUS = ["None", "Funded", "Submitted", "Released", "Refunded", "Disputed"] as const;

export type MilestoneStatusName = (typeof MILESTONE_STATUS)[number];
