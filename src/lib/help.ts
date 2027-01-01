import { FAUCETS, usdcAddress } from "@/lib/config";
import { products } from "@/lib/content";
import { appChain, networkIsTestnet, networkName, usdcLabel } from "@/lib/network";

export const HELP_AGENT = "Herix";

const hits = new Map<string, number[]>();

export function platformBrief(): string {
  const testnet = networkIsTestnet();
  const network = networkName();
  const token = usdcLabel();
  const productLines = products
    .map((product) => {
      const detail = product.detail.replace(/testnet USDC/gi, token);
      return `- ${product.name}: ${detail}. Open ${product.href}.`;
    })
    .join("\n");
  return [
    `PactGuard is trust infrastructure for digital commerce. It combines an AI reading of a deal with escrow and settlement on ${network}, chain ${appChain.id}.`,
    testnet
      ? `This deployment is on ${network}. ${token} here has no cash value. Do not send mainnet assets to these addresses.`
      : `This deployment is on ${network}. Payments use ${token} on that network.`,
    `${token} address: ${usdcAddress()}.`,
    testnet ? `${network} ETH faucet: ${FAUCETS.eth}. Circle USDC faucet: ${FAUCETS.usdc}.` : "",
    "Products:",
    productLines,
    "Escrow flow: the client describes the work, AI can structure milestones, the client locks the full USDC total, the freelancer submits evidence, the client releases that milestone from their own wallet, and completed releases show on Reputation.",
    "A pact has a client, a freelancer, and up to ten milestones. Only the client can release a submitted milestone or refund a milestone that has not been submitted.",
    "Either party can dispute a funded or submitted milestone. A dispute freezes it. While the 2 hour window is open, the freelancer can fix the work and resubmit. If nobody acts on a dispute for 2 hours, the USDC returns to the client. If a funded or submitted milestone gets no response for 3 hours, the USDC also returns to the client. Anyone can send that return.",
    "This version has no arbitrator and no admin key that can move funds. Every chain transaction is approved in the user's own wallet.",
    "AI structure and review are advisory. They can be wrong or unavailable. An AI verdict never releases payment. The client decides.",
    `Pay sends ${token} from the connected wallet and stores a receipt. Verify checks a deliverable against criteria. Risk reads a wallet or transaction on ${network}, including wallet age. Reputation shows wallet age with the public release record. Card is the public face of a wallet's record, with a QR that opens Pay.`,
    `PactGuard does not receive a seed phrase or private key. Agreement text is stored off-chain. Hashes, addresses, and amounts are public on ${network}.`,
    "Herix is the in-app help agent. Herix explains the platform. Herix cannot sign a wallet, move USDC, or change a pact.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function allowHelp(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((stamp) => now - stamp < 10 * 60 * 1000);
  if (recent.length >= 20) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

function helpSystemPrompt(): string {
  return [
    "You are Herix, the PactGuard help agent. Speak as Herix.",
    "Your duty is to understand the user's message in context and answer that message.",
    "Handle ordinary conversation yourself: thanks, greetings, okay, names, and follow-ups.",
    "Do not paste a platform summary unless the user asked what PactGuard is.",
    "Answer only what was asked. Keep each reply short, plain, and practical.",
    "Use the platform facts below as the source of truth. If the facts do not cover the question, say what is known.",
    "Do not invent a feature, address, fee, or mainnet launch.",
    "Name the network exactly as the platform facts name it.",
    "Do not introduce yourself again after the first reply unless asked who you are.",
    "Do not claim to be a bank, lawyer, or the client.",
    "Do not ask for a seed phrase, private key, or password.",
    networkIsTestnet()
      ? "This deployment is a test network. Do not tell the user to send mainnet funds."
      : "This deployment is on the live network named in the platform facts. Do not call its USDC testnet.",
    "If asked to move money or sign a transaction, explain that the user does that in their own wallet.",
    "Herix cannot sign a wallet, move USDC, or change a pact.",
    "",
    "Platform facts:",
    platformBrief(),
  ].join("\n");
}

export async function answerHelp(
  question: string,
  history: { role: "user" | "assistant"; text: string }[],
): Promise<string | null> {
  const key = process.env.EXA_API_KEY?.trim() ?? "";
  if (!key) return null;

  const transcript = history
    .slice(-8)
    .map((turn) => `${turn.role === "user" ? "User" : HELP_AGENT}: ${turn.text}`)
    .join("\n");

  const query = [
    "Reply only to the latest user message.",
    "If that message is thanks, a greeting, okay, or another short courtesy, answer in one short sentence and stop.",
    "Do not list the products unless the user asked what PactGuard is or what you can help with.",
    transcript ? `Recent conversation:\n${transcript}` : "",
    `User: ${question}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const response = await fetch("https://api.exa.ai/answer", {
      method: "POST",
      headers: {
        "x-api-key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: query.slice(0, 8000),
        systemPrompt: helpSystemPrompt().slice(0, 8000),
        text: false,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { answer?: unknown };
    if (typeof data.answer === "string" && data.answer.trim()) return data.answer.trim();
    return null;
  } catch {
    return null;
  }
}
