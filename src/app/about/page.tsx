import type { Metadata } from "next";
import { InfoPage, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "About · PactGuard",
  description: "What PactGuard is, and what the v0.1 escrow does.",
};

export default function AboutPage() {
  return (
    <InfoPage eyebrow="PactGuard" title="About">
      <InfoSection title="What it is">
        <p>
          PactGuard is trust infrastructure for digital commerce. It protects a digital agreement by combining an AI reading of the deal with
          escrow and settlement on a blockchain.
        </p>
        <p>
          The first product is freelancer escrow. A client and a freelancer lock testnet USDC against milestones. The freelancer submits
          evidence. The client decides whether to release that milestone.
        </p>
      </InfoSection>
      <InfoSection title="What the AI does">
        <p>
          The model can turn a description into milestones and can review submitted evidence against the acceptance criteria. That review is
          shown to the parties. It never releases, refunds, or freezes funds.
        </p>
      </InfoSection>
      <InfoSection title="What v0.1 includes">
        <p>
          PactGuard MVP v0.1 runs on Base Sepolia. A pact has a client, a freelancer, and up to ten milestones. The client funds the full
          total in one transaction. A milestone can be submitted, released by the client, refunded by the client before submission, or
          disputed by either party.
        </p>
        <p>
          A dispute freezes that milestone. While the 2 hour window is open, the freelancer can fix the work and resubmit evidence. The client
          can then release payment. If nobody acts for 2 hours, the USDC returns to the client. If a funded or submitted milestone
          gets no response for 3 hours, the USDC also returns to the client. Anyone can send that return. This version has no arbitrator and
          no admin key that can move funds.
        </p>
      </InfoSection>
      <InfoSection title="Pay, Verify, Risk, Reputation, and Card">
        <p>
          Pay sends testnet USDC from the connected wallet and stores a receipt. A request link opens Pay with the recipient, amount, and note already filled, and the payer sends from their own wallet. Verify checks a deliverable against criteria. Risk reads a
          wallet or a transaction on Base Sepolia, including wallet age and recent activity that is not a PactGuard pact. Reputation is a public record: wallet age, the on-chain count and volume of milestones released to a
          wallet, plus the pact counts around it. Card is the public face of that record: name, Basename, released USDC, pact counts, and a QR link. None of these move funds except Pay, and Pay only moves what the wallet signs.
        </p>
        <p>
          The API is the same set of HTTP routes the app uses. Another product can read reputation, pacts, and receipts, and can write only with
          the wallet signature of the party who is allowed to act.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
