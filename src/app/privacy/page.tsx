import type { Metadata } from "next";
import { InfoPage, InfoSection } from "@/components/info-page";

export const metadata: Metadata = {
  title: "Privacy · PactGuard",
  description: "What PactGuard stores, what is public on-chain, and what is sent to an AI provider.",
};

export default function PrivacyPage() {
  return (
    <InfoPage eyebrow="PactGuard" title="Privacy">
      <p>Effective 3 December 2026. This notice describes the PactGuard MVP v0.1 app you are using.</p>
      <InfoSection title="Wallet">
        <p>
          You connect a wallet in your browser. PactGuard does not receive your seed phrase or private key, and it cannot move funds without
          a transaction you sign. The app reads your address and testnet USDC balance.
        </p>
      </InfoSection>
      <InfoSection title="Traffic">
        <p>
          The app records page views, an anonymous visitor id stored in your browser, and the labels of buttons and links you click. A
          connected wallet address is stored with those events when a wallet is connected. These records are private to the operator of this
          deployment. The operator opens them with an access token or the owner wallet. They are not shown on a public page.
        </p>
      </InfoSection>
      <InfoSection title="What we store">
        <p>
          Agreement text is stored off-chain so the app can show it later. That includes the title, summary, milestone text, amounts, the
          client and freelancer addresses, evidence you submit, and the AI review of that evidence. Pay stores a receipt for a USDC
          transfer: the wallets, the amount, your note, and the transaction hash. Verify stores the criteria, the evidence, and the review.
          Risk stores the wallet or transaction you asked about and the reading that came back. A signature is stored once so the same signed
          request cannot be replayed.
        </p>
        <p>This MVP keeps that record in a database controlled by the operator of this deployment.</p>
      </InfoSection>
      <InfoSection title="What is public">
        <p>
          Creating, funding, submitting, releasing, refunding, and disputing a pact writes to Base Sepolia. A Pay transfer does too.
          Addresses, amounts, terms hashes, and evidence hashes are public on that network. Anyone can read them.
        </p>
      </InfoSection>
      <InfoSection title="Name and email">
        <p>
          A wallet can save a name and an email. A pact can also store the names and emails the client entered for both parties. Those stay
          off-chain. They are not written to Base Sepolia. Anyone who can open the pact in this app can read them, the same way they can read
          the agreement text.
        </p>
        <p>
          If the operator configures a mail provider, both parties are emailed when USDC is locked, released, refunded, or sent with Pay. The
          freelancer is also emailed when they are named, the client when evidence is submitted, and the freelancer when the client declines.
          The message carries the amount, the pact or Pay link, and the transaction when one exists. Addresses come from the profile, the pact,
          or the emails entered for that payment. Connecting the assigned wallet is still required to act. If no provider is configured, the
          name and email stay stored and no message is sent.
        </p>
      </InfoSection>
      <InfoSection title="AI provider">
        <p>
          If the operator has configured an AI key, the deal description and the evidence text are sent to that model provider so it can
          structure milestones or review a delivery. Questions you ask Herix, the in-app help chat, are sent to the same provider so it can
          answer from the platform notes. If no key is configured, those requests stay in the app and the automated review is
          unavailable.
        </p>
      </InfoSection>
      <InfoSection title="API">
        <p>
          The same records are available over HTTP at the routes listed on the API page and in the developer docs. A read does not require a signature. Reputation responses
          leave out email. Writes still require the wallet signature, or a confirmed transaction when money has already moved.
        </p>
      </InfoSection>
      <InfoSection title="Other services">
        <p>
          Chain reads go through the Base Sepolia RPC configured for this deployment. Faucet links leave PactGuard and are run by their own
          operators. We do not sell personal information.
        </p>
      </InfoSection>
      <InfoSection title="Retention">
        <p>
          Off-chain records stay until the operator of this deployment deletes them. On-chain records cannot be deleted. This testnet app
          does not publish a support inbox; ask the operator of the deployment you are using if you want a stored agreement removed.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
