import { connectorsForWallets, type WalletDetailsParams } from "@rainbow-me/rainbowkit";
import { coinbaseWallet, metaMaskWallet, walletConnectWallet } from "@rainbow-me/rainbowkit/wallets";
import { createStore, type EIP6963ProviderDetail } from "mipd";
import { createConfig, createConnector, createStorage, http, noopStorage } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";

const rpc = process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC?.trim();
const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim() || "21fef48091f12692cad574a6f7753643";

type InjectedEthereum = {
  isCoinbaseWallet?: boolean;
  providers?: InjectedEthereum[];
};

function walletInstalled() {
  if (typeof window === "undefined") return false;
  const browser = window as Window & {
    coinbaseWalletExtension?: unknown;
    ethereum?: InjectedEthereum;
  };
  if (browser.coinbaseWalletExtension) return true;
  const ethereum = browser.ethereum as InjectedEthereum | undefined;
  if (ethereum?.isCoinbaseWallet) return true;
  if (ethereum?.providers?.some((provider) => provider.isCoinbaseWallet)) return true;
  return createStore()
    .getProviders()
    .some((provider: EIP6963ProviderDetail) => provider.info.rdns === "com.coinbase.wallet");
}

function wallet(params: { appName: string; appIcon?: string }) {
  coinbaseWallet.preference = "eoaOnly";
  const app = coinbaseWallet(params);
  return {
    ...app,
    id: "coinbase",
    name: "Wallet",
    shortName: "Wallet",
    rdns: "com.coinbase.wallet",
    createConnector: (walletDetails: WalletDetailsParams) => {
      const openExtension = injected({ target: "coinbaseWallet" });
      const openApp = app.createConnector(walletDetails);
      return createConnector((config) => {
        const extension = openExtension(config);
        const popup = openApp(config);
        return {
          ...popup,
          ...walletDetails,
          async getProvider() {
            if (walletInstalled()) {
              const provider = await extension.getProvider();
              if (provider) return provider;
            }
            return popup.getProvider();
          },
          async connect(parameters) {
            if (walletInstalled()) {
              const provider = await extension.getProvider();
              if (provider) return extension.connect(parameters);
            }
            return popup.connect(parameters);
          },
        };
      });
    },
  };
}

const storage = createStorage({
  storage: typeof window === "undefined" ? noopStorage : window.localStorage,
});

export const config = createConfig({
  chains: [baseSepolia],
  ssr: true,
  storage,
  connectors: connectorsForWallets(
    [
      {
        groupName: "Popular",
        wallets: [wallet, metaMaskWallet, walletConnectWallet],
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
