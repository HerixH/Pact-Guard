import { connectorsForWallets, type WalletDetailsParams } from "@rainbow-me/rainbowkit";
import { coinbaseWallet, metaMaskWallet, walletConnectWallet } from "@rainbow-me/rainbowkit/wallets";
import { createStore, type EIP6963ProviderDetail } from "mipd";
import { createConfig, createConnector, createStorage, http, noopStorage } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";

const rpc = process.env.NEXT_PUBLIC_BASE_SEPOLIA_RPC?.trim();
const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim() || "21fef48091f12692cad574a6f7753643";
const pathKey = "coinbase.path";

type InjectedEthereum = {
  isCoinbaseWallet?: boolean;
  providers?: InjectedEthereum[];
};

type WalletPath = "extension" | "popup";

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

function appUrl() {
  if (typeof window !== "undefined") return window.location.origin;
  return "https://pact-guard.fly.dev";
}

async function settle(task: Promise<unknown>, ms = 1500) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      task,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Wallet request timed out.")), ms);
      }),
    ]);
  } catch {
    // The app session still has to clear when the wallet call stalls.
  } finally {
    if (timer) clearTimeout(timer);
  }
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

        async function savedPath() {
          const value = await config.storage?.getItem(pathKey);
          return value === "extension" || value === "popup" ? value : null;
        }

        async function extensionReady() {
          if (!walletInstalled()) return false;
          return Boolean(await extension.getProvider());
        }

        async function active() {
          const path = await savedPath();
          if (path === "popup") return popup;
          if (path === "extension" && (await extensionReady())) return extension;
          if (await extensionReady()) return extension;
          return popup;
        }

        async function remember(path: WalletPath) {
          await config.storage?.setItem(pathKey, path);
        }

        return {
          ...popup,
          ...walletDetails,
          async setup() {
            await extension.setup?.();
            await popup.setup?.();
          },
          async connect(parameters) {
            if (await extensionReady()) {
              await remember("extension");
              return extension.connect(parameters);
            }
            await remember("popup");
            return popup.connect(parameters);
          },
          async disconnect() {
            const target = await active();
            await settle(target.disconnect());
            if (target === extension) {
              await config.storage?.setItem(`${extension.id}.disconnected`, true);
            }
            await config.storage?.removeItem(pathKey);
          },
          async getAccounts() {
            return (await active()).getAccounts();
          },
          async getChainId() {
            return (await active()).getChainId();
          },
          async getProvider(parameters) {
            return (await active()).getProvider(parameters);
          },
          async isAuthorized() {
            return (await active()).isAuthorized();
          },
          async switchChain(parameters) {
            const target = await active();
            if (!target.switchChain) throw new Error("This wallet cannot switch networks.");
            return target.switchChain(parameters);
          },
          onAccountsChanged(accounts) {
            void active().then((target) => target.onAccountsChanged(accounts));
          },
          onChainChanged(chainId) {
            void active().then((target) => target.onChainChanged(chainId));
          },
          onDisconnect(error) {
            void active().then((target) => target.onDisconnect(error));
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
      appUrl: appUrl(),
      appIcon: `${appUrl()}/icon.png`,
    },
  ),
  transports: {
    [baseSepolia.id]: http(rpc || undefined),
  },
});
