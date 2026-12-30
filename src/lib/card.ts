import { reverseBasename } from "@/lib/basename";
import { reputationFor } from "@/lib/reputation";

export type PactGuardCard = {
  wallet: string;
  name: string;
  basename: string;
  releasedCount: string;
  releasedVolume: string;
  asClient: number;
  asFreelancer: number;
  onChain: boolean;
};

export async function cardFor(wallet: string): Promise<PactGuardCard | null> {
  const record = await reputationFor(wallet);
  if (!record) return null;
  const basename = (await reverseBasename(record.wallet).catch(() => null)) ?? "";
  return {
    wallet: record.wallet,
    name: record.name,
    basename,
    releasedCount: record.onChain?.releasedCount ?? "0",
    releasedVolume: record.onChain?.releasedVolume ?? "0",
    asClient: record.onChain?.asClient ?? record.saved.asClient,
    asFreelancer: record.onChain?.asFreelancer ?? record.saved.asFreelancer,
    onChain: Boolean(record.onChain),
  };
}
