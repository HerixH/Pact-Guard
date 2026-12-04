import { keccak256, toBytes, type Hex } from "viem";

export type TermsMilestone = {
  index?: number;
  title: string;
  description: string;
  criteria: string;
  amount: string;
};

export function termsHashOf(input: {
  title: string;
  summary: string;
  milestones: TermsMilestone[];
}): Hex {
  const ordered = input.milestones
    .map((milestone, index) => ({ ...milestone, index: milestone.index ?? index }))
    .sort((left, right) => left.index - right.index);

  const canonical = {
    title: input.title.trim(),
    summary: input.summary.trim(),
    milestones: ordered.map((milestone) => ({
      title: milestone.title.trim(),
      description: milestone.description.trim(),
      criteria: milestone.criteria.trim(),
      amount: milestone.amount,
    })),
  };

  return keccak256(toBytes(JSON.stringify(canonical)));
}

export function evidenceHashOf(text: string): Hex {
  return keccak256(toBytes(text));
}
