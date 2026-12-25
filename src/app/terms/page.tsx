import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "Terms and conditions · PactGuard",
  description: "Terms for using PactGuard MVP v0.1 on Base Sepolia.",
};

export default function TermsPage() {
  return (
    <InfoPage eyebrow="PactGuard" title="Terms">
      <p>Effective 3 December 2026. These terms cover use of the PactGuard MVP v0.1 app and the escrow contract it points to.</p>
      <InfoSection title="Testnet only">
        <p>
          v0.1 is test software on Base Sepolia. USDC in this app is testnet USDC. It has no cash value. Do not send mainnet assets to these
          addresses.
        </p>
      </InfoSection>
      <InfoSection title="Not a bank or a lawyer">
        <p>
          PactGuard is not a bank, custodian of mainnet funds, exchange, or law firm. Nothing in the app is legal, financial, or tax advice.
          You are responsible for the agreement you write and for the wallet you use.
        </p>
      </InfoSection>
      <InfoSection title="How escrow works">
        <p>
          The client funds the pact. The freelancer submits evidence. Only the client can release a submitted milestone or refund a milestone
          that has not been submitted. Either party can dispute a funded or submitted milestone. A dispute freezes it. While the 2 hour window
          is open, the freelancer can fix the work and resubmit evidence. If nobody acts on a dispute for 2 hours, the USDC returns to the client.
          If a funded or submitted milestone gets no response for 3 hours, the USDC returns to the client. This version has no arbitrator and no
          administrator who can take the funds out.
        </p>
        <p>You approve every chain transaction in your own wallet. A transaction that confirms cannot be undone.</p>
      </InfoSection>
      <InfoSection title="AI review">
        <p>
          Structure and review features are advisory. They can be wrong, incomplete, or unavailable when no model key is configured. An AI
          verdict does not release payment. The client decides.
        </p>
      </InfoSection>
      <InfoSection title="Your content">
        <p>
          You keep responsibility for the text, evidence, and addresses you submit. Do not put secrets, credentials, or another person’s
          private information into a pact. Agreement text may be stored by this deployment and, when AI is enabled, sent to the model
          provider. Hashes of the terms and evidence are written on-chain. See the <Link className="text-[#c6f000] hover:underline" href="/privacy">privacy notice</Link>.
        </p>
      </InfoSection>
      <InfoSection title="Acceptable use">
        <p>
          Do not use PactGuard to break the law, to phish, to impersonate another party, or to interfere with the app or the contract. The
          operator may stop serving a deployment that is being abused.
        </p>
      </InfoSection>
      <InfoSection title="No warranty">
        <p>
          The app and contract are provided as is. They may contain defects, the RPC or model provider may be unavailable, and testnet state
          may be reset by the network. To the extent the law allows, the operator is not liable for lost testnet assets, failed
          transactions, or decisions you make from an AI review.
        </p>
      </InfoSection>
      <InfoSection title="Changes">
        <p>These terms can be updated by publishing a new version on this page. Continuing to use the app after that means you accept the update.</p>
      </InfoSection>
    </InfoPage>
  );
}
