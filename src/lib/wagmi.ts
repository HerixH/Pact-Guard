import { connectorsForWallets } from "@rainbow-me/rainbowkit";
import { base, metaMaskWallet, walletConnectWallet } from "@rainbow-me/rainbowkit/wallets";
import { createConfig, http } from "wagmi";
import { baseSepolia } from "wagmi/chains";

const rpc = process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC?.trim();
const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim() || "21fef48091f12692cad574a6f7753643";

export const config = createConfig({
  chains: [baseSepolia],
  ssr: true,
  connectors: connectorsForWallets(
    [
      {
        groupName: "Popular",
        wallets: [base, metaMaskWallet, walletConnectWallet],
      },
    ],
    {
      projectId,
      appName: "PactGuard",
      appDescription: "AI-powered programmable escrow",
      appUrl: "http://localhost:3000",
    },
  ),
  transports: {
    [baseSepolia.id]: http(rpc || undefined),
  },
});
