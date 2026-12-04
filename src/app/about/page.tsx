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
        <p>A dispute only freezes that milestone. This version has no arbitrator and no admin key that can move funds.</p>
      </InfoSection>
      <InfoSection title="What comes later">
        <p>
          Pay, Verify, Risk, Reputation, and the API are on the roadmap. They are not part of this release. Reputation in v0.1 is the
          on-chain count and volume of milestones released to a wallet.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
