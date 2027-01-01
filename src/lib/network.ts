import { baseSepolia } from "viem/chains";

export const appChain = baseSepolia;

export function networkName(): string {
  return appChain.name;
}

export function networkIsTestnet(): boolean {
  return Boolean(appChain.testnet);
}

export function usdcLabel(): string {
  return networkIsTestnet() ? "testnet USDC" : "USDC";
}

export function explorerRest(): string {
  return networkIsTestnet() ? "https://base-sepolia.blockscout.com/api/v2" : "https://base.blockscout.com/api/v2";
}
