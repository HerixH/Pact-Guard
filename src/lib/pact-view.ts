import type { Address, Hex } from "viem";

export type ChainPactView = {
  client: Address;
  freelancer: Address;
  token: Address;
  termsHash: Hex;
  createdAt: bigint;
  amounts: readonly bigint[];
  statuses: readonly number[];
  evidenceHashes: readonly Hex[];
};

type ChainPactTuple = readonly [
  Address,
  Address,
  Address,
  Hex,
  bigint,
  readonly bigint[],
  readonly number[],
  readonly Hex[],
];

export function asChainPact(value: ChainPactView | ChainPactTuple): ChainPactView {
  if ("client" in value) return value;
  return {
    client: value[0],
    freelancer: value[1],
    token: value[2],
    termsHash: value[3],
    createdAt: value[4],
    amounts: value[5],
    statuses: value[6],
    evidenceHashes: value[7],
  };
}
