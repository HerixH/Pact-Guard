import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage, InfoSection } from "@/components/info-page";
import { apiCatalog } from "@/lib/api-catalog";

export const metadata: Metadata = {
  title: "API docs · PactGuard",
  description: "How a developer calls the PactGuard HTTP API.",
};

const readExample = `curl "https://your-host/api/reputation?wallet=0x1111111111111111111111111111111111111111"`;

const readResponse = `{
  "card": {
    "wallet": "0x1111111111111111111111111111111111111111",
    "name": "Example",
    "onChain": null,
    "saved": { "asClient": 0, "asFreelancer": 0 }
  }
}`;

const signExample = `import { keccak256, toBytes } from "viem";

function stableStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  const entries = Object.entries(value)
    .filter(([, entry]) => entry !== undefined)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  return "{" + entries.map(([key, entry]) => JSON.stringify(key) + ":" + stableStringify(entry)).join(",") + "}";
}

const payload = { description, budget };
const nonce = Date.now();
const message = [
  "PactGuard v0.1",
  "Action: structure",
  "Wallet: " + wallet.toLowerCase(),
  "Nonce: " + nonce,
  "Payload: " + keccak256(toBytes(stableStringify(payload))),
].join("\\n");

const signature = await walletClient.signMessage({ account: wallet, message });

await fetch("/api/ai/structure", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ ...payload, wallet, nonce, signature }),
});`;

export default function ApiDocsPage() {
  return (
    <InfoPage eyebrow="PactGuard API v0.1" title="Docs">
      <InfoSection title="Start here">
        <p>
          Call the same HTTP routes the PactGuard app uses. The host is your deployment. Locally that is http://localhost:3000. There is no API
          key.
        </p>
        <p>
          Chain id {apiCatalog.chainId} ({apiCatalog.chain}). Testnet USDC {apiCatalog.usdc}. The machine-readable index is{" "}
          <Link className="text-white underline" href="/api/catalog">
            GET /api/catalog
          </Link>
          . Try a read on the{" "}
          <Link className="text-white underline" href="/api">
            API page
          </Link>
          .
        </p>
      </InfoSection>

      <InfoSection title="A public read">
        <p>Send GET. No header and no signature. Reputation, pay, verify, and risk accept any caller.</p>
        <pre className="overflow-auto rounded-xl border border-white/10 bg-[#141816] p-4 text-xs leading-5 text-zinc-200">{readExample}</pre>
        <p>A real response looks like this. Email is omitted. onChain stays null until the escrow contract address is configured.</p>
        <pre className="overflow-auto rounded-xl border border-white/10 bg-[#141816] p-4 text-xs leading-5 text-zinc-200">{readResponse}</pre>
        <p>
          An address that is not a wallet returns {"{ card: null }"} for reputation, an empty list for pay, verify, and risk, and 400 for pacts
          and profile. A known wallet with no saved profile returns {"{ profile: null }"}.
        </p>
      </InfoSection>

      <InfoSection title="A signed write">
        <p>
          Build the payload for that action, hash its canonical JSON with keccak256, and have the wallet sign the five-line message. Send those
          payload fields together with wallet, nonce, and signature. Content-Type is application/json.
        </p>
        <p>
          The nonce is the current time in milliseconds. It expires after 10 minutes and cannot be more than one minute ahead. Each signature can
          be posted once. The wallet line is the address in lowercase. Object keys in the hashed JSON are sorted. Undefined fields are dropped.
          wallet, nonce, and signature are never part of the hash.
        </p>
        <pre className="overflow-auto rounded-xl border border-white/10 bg-[#141816] p-4 text-xs leading-5 text-zinc-200">{signExample}</pre>
        <p>Change Action and the hashed object to match the route in the list below.</p>
      </InfoSection>

      <InfoSection title="When money already moved">
        <p>
          Pay, release, and refund are not signed a second time. The wallet already approved the transfer. POST the transaction hash. PactGuard
          reads the receipt on Base Sepolia and stores the record only when that transaction succeeded and matches the expected USDC transfer or
          escrow event.
        </p>
        <p>A release still happens in the client wallet. This API has no key that can send or release USDC.</p>
      </InfoSection>

      <InfoSection title="Errors">
        <p>A failed call returns {"{ error: string }"}.</p>
        <div className="grid gap-3">
          {apiCatalog.errors.map((error) => (
            <p key={error.status}>
              <span className="font-semibold text-white">{error.status}</span> {error.detail}
            </p>
          ))}
        </div>
        <p>If the model is not configured, structure and review still respond, with available set to false. That is a 200.</p>
      </InfoSection>

      <InfoSection title="Routes">
        <div className="grid gap-4">
          {apiCatalog.routes.map((route) => (
            <article key={`${route.method} ${route.path}`} className="rounded-2xl border border-white/10 bg-[#141816] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">
                {route.method} · {route.auth === "none" ? "Public" : route.auth}
              </p>
              <p className="mt-2 break-all font-semibold text-white">{route.path}</p>
              <p className="mt-2 text-zinc-300">{route.detail}</p>
              {"body" in route ? <p className="mt-2 text-zinc-400">Body: {route.body}</p> : null}
              <p className="mt-2 text-zinc-400">Returns: {route.returns}</p>
            </article>
          ))}
        </div>
      </InfoSection>

      <InfoSection title="Amounts, statuses, and addresses">
        <p>
          Pact milestone amounts are USDC base units, 6 decimals, sent as decimal strings. One USDC is &quot;1000000&quot;. Structure returns
          display amounts such as &quot;250.00&quot;. Store addresses in lowercase when you compare them. Names and emails stay off-chain and are
          not part of the on-chain terms hash.
        </p>
        <p>
          Milestone status is a number: 0 none, 1 funded, 2 submitted, 3 released, 4 refunded, 5 disputed. Released volume on a reputation card is
          also a base-unit string. Wallet age is the time since the first public transaction on this network.
        </p>
      </InfoSection>
    </InfoPage>
  );
}
