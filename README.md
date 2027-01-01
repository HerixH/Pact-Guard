# PactGuard

PactGuard is trust infrastructure for digital commerce. It protects a digital agreement by combining an AI reading of the deal with escrow and settlement on Base Sepolia.

The first product is freelancer escrow. A client locks testnet USDC against milestones. The freelancer submits evidence. Only the client can release that milestone. AI can structure the deal and review the evidence. The review is advisory. The client decides.

Live app: [https://pact-guard.fly.dev](https://pact-guard.fly.dev)

This deployment is test software. Testnet USDC has no cash value. Do not send mainnet assets to these addresses.

## Products

| Product | Path | What it does |
| --- | --- | --- |
| Escrow | `/app` | Create, fund, submit, release, refund, dispute, and reclaim milestone pacts |
| Pay | `/pay` | Send or request testnet USDC and store a receipt |
| Verify | `/verify` | Check a deliverable against written criteria |
| Risk | `/risk` | Read a wallet or transaction, including wallet age |
| Reputation | `/reputation` | Public record of wallet age, releases, and pact counts |
| Card | `/card` | Connected-wallet card with a QR that opens Pay |
| API | `/api` | Same HTTP routes the app uses |
| Help | in-app chat | Herix answers questions about PactGuard |

## Escrow workflow

A pact has one client, one freelancer, and up to ten milestones. The client funds the full total in one transaction. Milestones then move one at a time.

```mermaid
flowchart TD
  A[Client describes the work] --> B{EXA_API_KEY set?}
  B -->|Yes| C[AI structures milestones]
  B -->|No| D[Client edits milestones by hand]
  C --> E[Client funds the full USDC total]
  D --> E
  E --> F[Milestone is Funded]
  F --> G[Freelancer submits evidence]
  G --> H[Milestone is Submitted]
  H --> I{EXA_API_KEY set?}
  I -->|Yes| J[AI reviews evidence against criteria]
  I -->|No| K[Review says automated review is unavailable]
  J --> L[Client reads the review]
  K --> L
  L --> M{Client decision}
  M -->|Release| N[USDC goes to the freelancer]
  M -->|Decline or wait| H
  N --> O[Reputation counters update]
  O --> P{More milestones?}
  P -->|Yes| F
  P -->|No| Q[Pact complete]
```

Only the client wallet can release a submitted milestone or refund a milestone that has not been submitted. Every chain transaction is approved in the user's own wallet.

### Milestone states

| Code | Status | Meaning |
| --- | --- | --- |
| 0 | None | Unused slot |
| 1 | Funded | USDC is locked. The freelancer can submit evidence |
| 2 | Submitted | Evidence is on-chain. The client can release |
| 3 | Released | USDC went to the freelancer |
| 4 | Refunded | USDC returned to the client |
| 5 | Disputed | Milestone is frozen |

```mermaid
stateDiagram-v2
  [*] --> Funded: client funds the pact
  Funded --> Submitted: freelancer submits evidence
  Funded --> Refunded: client refunds before submission
  Funded --> Disputed: either party disputes
  Submitted --> Released: client releases
  Submitted --> Disputed: either party disputes
  Disputed --> Submitted: freelancer resubmits within 2 hours
  Disputed --> Refunded: 2 hours pass with no resubmit
  Funded --> Refunded: 3 hours with no response
  Submitted --> Refunded: 3 hours with no response
  Released --> [*]
  Refunded --> [*]
```

### Dispute and timeout clocks

```mermaid
flowchart TD
  A[Funded or Submitted milestone] --> B{What happens?}
  B -->|Party disputes| C[Milestone freezes]
  C --> D{Freelancer resubmits within 2 hours?}
  D -->|Yes| E[Back to Submitted]
  D -->|No| F[Anyone can reclaim]
  F --> G[USDC returns to the client]
  B -->|No response for 3 hours| F
  E --> H[Client can release]
```

- Dispute window: 2 hours. The freelancer can fix the work and resubmit while it is open.
- Response window: 3 hours. A funded or submitted milestone with no response can be returned.
- Anyone can send the timed return after the window closes.
- This version has no arbitrator and no admin key that can move funds.
- Older escrow deployments may not enforce the clocks. The current Fly escrow does.

Current escrow on Fly: `0xA973f7537419F6dD5300012894047199C6E38A86`  
Testnet USDC: `0x036CbD53842c5426634e7929541eC2318f3dCF7e`  
Chain: Base Sepolia, chain id `84532`

## Other workflows

### Pay

```mermaid
flowchart TD
  A[Payer opens Pay] --> B{How did they arrive?}
  B -->|Direct| C[Enter recipient, amount, and note]
  B -->|Request link or card QR| D[Recipient, amount, and note are filled]
  B -->|CSV or Excel sheet| E[Review rows]
  C --> F[Wallet sends testnet USDC]
  D --> F
  E --> F
  F --> G[App stores a receipt]
  G --> H[Receipt opens at /tx/hash]
```

Pay moves only what the connected wallet signs. A request link does not pull funds.

### Verify

```mermaid
flowchart LR
  A[Connect wallet] --> B[Enter criteria and evidence]
  B --> C[Sign the check]
  C --> D[AI review when Exa is configured]
  D --> E[Verdict: pass, gaps, or fail]
```

Verify never moves USDC.

### Risk

```mermaid
flowchart TD
  A[Connect wallet] --> B[Enter a wallet or transaction]
  B --> C[Sign the reading]
  C --> D[Read Base Sepolia activity]
  D --> E[Wallet age from first public transaction]
  D --> F[USDC, escrow, and outside activity]
  D --> G[Public web pages when Exa is configured]
  E --> H[Advisory level: low, watch, or high]
  F --> H
  G --> H
```

Risk cannot freeze an address. Wallet age is the time since the first public transaction on this network. A wallet with no history shows `None yet`.

### Reputation and Card

```mermaid
flowchart LR
  A[Any wallet address] --> B[Reputation record]
  B --> C[Wallet age]
  B --> D[Released count and USDC volume]
  B --> E[Pact counts]
  F[Connected wallet] --> G[Card]
  G --> H[Name, Basename, released USDC]
  G --> I[QR opens Pay for that wallet]
```

Reputation is public. Email is omitted. Card requires a connected wallet to open, download, or share.

### Help

Herix is the in-app help agent. It explains PactGuard. It cannot sign a wallet, move USDC, or change a pact. Help uses the same Exa key as the AI review when that key is configured.

## What lives where

```mermaid
flowchart LR
  subgraph Wallet
    A[User signs messages and transactions]
  end
  subgraph App
    B[Next.js app]
    C[SQLite database]
  end
  subgraph Chain
    D[PactEscrow]
    E[Base Sepolia USDC]
  end
  A --> B
  B --> C
  B --> D
  D --> E
```

On-chain: pact parties, amounts, terms hash, evidence hash, milestone status, clocks, and reputation counters.

Off-chain: agreement text, names, emails, evidence text, AI reviews, Pay receipts, Verify records, Risk readings, profiles, and used signatures.

The contract stores hashes. The app stores the text those hashes point to.

## Pages

| Path | Purpose |
| --- | --- |
| `/` | Home |
| `/app` | Escrow list for the connected wallet |
| `/app/new` | Create a pact |
| `/app/pacts/[id]` | One pact |
| `/pay` | Send or request USDC |
| `/verify` | Criteria check |
| `/risk` | Wallet or transaction reading |
| `/reputation` | Public wallet record |
| `/card` | Wallet card |
| `/tx/[hash]` | Transaction receipt |
| `/api` | API explorer |
| `/api/docs` | API notes |
| `/about` | Product notes |
| `/privacy` | Privacy notice |
| `/terms` | Terms |
| `/stats` | Private analytics for the operator |

## Run locally

Requirements: Node.js 22, npm, and a wallet on Base Sepolia.

```bash
npm install
copy .env.example .env
npx prisma migrate dev --name init
npm run dev
```

On macOS or Linux, use `cp .env.example .env`.

Open [http://localhost:3000](http://localhost:3000).

Gas comes from a Base Sepolia faucet: [https://portal.cdp.coinbase.com/products/faucet](https://portal.cdp.coinbase.com/products/faucet)  
Test USDC comes from Circle: [https://faucet.circle.com/](https://faucet.circle.com/)

With `EXA_API_KEY`, PactGuard can structure milestones, review evidence, read linked pages, and run Herix. Without it, milestones are edited by hand, and the review step says automated review is unavailable.

## Environment

Copy `.env.example` and fill the values you need. Do not commit `.env`.

| Variable | Role |
| --- | --- |
| `DATABASE_URL` | SQLite path. Local default is `file:./dev.db` |
| `EXA_API_KEY` | AI structure, review, Verify, Risk web reads, and Herix |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect, if you use it |
| `NEXT_PUBLIC_BASE_SEPOLIA_RPC` | Browser RPC |
| `BASE_SEPOLIA_RPC` | Server RPC |
| `NEXT_PUBLIC_ESCROW_ADDRESS` | Current PactEscrow address |
| `NEXT_PUBLIC_USDC_ADDRESS` | USDC token address |
| `USDC_ADDRESS` | Server USDC address |
| `RESEND_API_KEY` | Optional mail |
| `MAIL_FROM` | Optional mail sender |
| `APP_ORIGIN` | Public origin for links and mail |
| `ANALYTICS_WALLETS` | Wallets allowed to open `/stats` |
| `ANALYTICS_TOKEN` | Token for private analytics reads |
| `NEXT_PUBLIC_BASE_BUILDER_CODE` | Base builder attribution code |
| `DEPLOYER_PRIVATE_KEY` | Used only when deploying the contract |

## Contract

```bash
cd contracts
git clone --depth 1 https://github.com/foundry-rs/forge-std lib/forge-std
git clone --depth 1 https://github.com/OpenZeppelin/openzeppelin-contracts lib/openzeppelin-contracts
forge test
```

From the repo root you can also run `npm run test:contracts`.

Deploy to Base Sepolia with Circle testnet USDC. Confirm the token address in Circle's docs before a real deploy.

PowerShell:

```powershell
$env:BASE_SEPOLIA_RPC="https://base-sepolia-rpc.publicnode.com"
$env:DEPLOYER_PRIVATE_KEY="YOUR_KEY"
cd contracts
forge script script/Deploy.s.sol --rpc-url $env:BASE_SEPOLIA_RPC --broadcast --private-key $env:DEPLOYER_PRIVATE_KEY
```

Put the deployed address in `NEXT_PUBLIC_ESCROW_ADDRESS`. Keep the deployer key out of git and out of the README.

## Hosted deploy

The Fly app is `pact-guard`. Public build args live in `fly.toml`. Secrets such as `EXA_API_KEY` stay in Fly secrets.

```bash
fly deploy -a pact-guard
```

The machine stores SQLite on the `data` volume at `/data/sqlite.db`. The process listens on `8080`.

## API

Reads are public HTTP calls. Writes need a wallet signature, or a confirmed Base Sepolia transaction when money has already moved. Full notes: `/api/docs`. Catalog: `GET /api/catalog`.

A signed request includes:

```text
PactGuard v0.1
Action: <action>
Wallet: <lowercase address>
Nonce: <unix milliseconds>
Payload: <keccak256 of the canonical JSON payload>
```

The nonce expires after 10 minutes. A used signature cannot be replayed.

| Method | Path | Auth |
| --- | --- | --- |
| GET | `/api/reputation?wallet=` | none |
| GET | `/api/card?wallet=` | none |
| GET | `/api/pacts?wallet=` | none |
| GET | `/api/pacts/:id` | none |
| GET | `/api/pacts/:id/clock` | none |
| GET | `/api/pay?wallet=` | none |
| GET | `/api/verify?wallet=` | none |
| GET | `/api/risk?wallet=` | none |
| GET | `/api/profile?wallet=` | none |
| GET | `/api/basename?name=` | none |
| POST | `/api/ai/structure` | signature |
| POST | `/api/ai/review` | signature |
| POST | `/api/pacts` | signature, after funding |
| POST | `/api/pacts/:id/evidence` | signature |
| POST | `/api/pacts/:id/notice` | signature or confirmed transaction |
| POST | `/api/pay` | confirmed USDC transfer |
| POST | `/api/pay/sheet` | none, review only |
| POST | `/api/verify` | signature |
| POST | `/api/risk` | signature |
| POST | `/api/profile` | signature |
| POST | `/api/help` | none, rate limited |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local Next.js server |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run test:contracts` | Foundry tests |

## Repository layout

```text
src/app          Pages and API routes
src/components   UI
src/lib          Chain, auth, escrow, pay, risk, reputation, help
contracts        PactEscrow, deploy script, Foundry tests
prisma           SQLite schema and migrations
public           Icons and static assets
fly.toml         Fly app config
```

## Safety

- PactGuard does not receive a seed phrase or private key.
- AI structure and review can be wrong or unavailable. An AI verdict never releases payment.
- A confirmed chain transaction cannot be undone.
- Names and emails stay off-chain. Addresses, amounts, and hashes are public on Base Sepolia.
- Do not put secrets or another person's private information into a pact.

See `/privacy` and `/terms` in the app for the full notices.
