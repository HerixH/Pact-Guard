# PactGuard

PactGuard protects digital agreements by combining AI-powered verification with blockchain-based escrow and settlement.

AI-powered programmable escrow for trusted digital commerce. The first product is freelancer escrow on Base Sepolia. AI can structure a deal and review evidence. Only the client can release a milestone.

## Run locally

```bash
npm install
npx prisma migrate dev --name init
npm run dev
```

Copy `.env.example` to `.env` if you do not already have one. With `EXA_API_KEY`, PactGuard reads linked pages and writes the review. Without it, milestones are edited by hand, and the review step says automated review is unavailable.

## Contract

```bash
cd contracts
git clone --depth 1 https://github.com/foundry-rs/forge-std lib/forge-std
git clone --depth 1 https://github.com/OpenZeppelin/openzeppelin-contracts lib/openzeppelin-contracts
forge test
```

Deploy to Base Sepolia with the official Circle testnet USDC (`0x036CbD53842c5426634e7929541eC2318f3dCF7e`; confirm the address in Circle's docs before a real deploy):

```bash
forge script script/Deploy.s.sol --rpc-url %BASE_SEPOLIA_RPC% --broadcast --private-key %DEPLOYER_PRIVATE_KEY%
```

Put the deployed address in `NEXT_PUBLIC_ESCROW_ADDRESS`. Gas comes from a Base Sepolia faucet. Test USDC comes from the Circle faucet.

Agreement text, evidence, and AI reviews live in the local SQLite database. The contract stores the terms hash, evidence hash, balances, and reputation counters.

A dispute freezes that milestone. While the 2 hour window is open, the freelancer can resubmit evidence. This version has no arbitrator.
