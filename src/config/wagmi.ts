import { createConfig, createStorage, http } from "wagmi";
import { coinbaseWallet, injected, walletConnect } from "wagmi/connectors";
import { env } from "./env";

const APP_NAME = "Consent Ledger";

const metadata = {
  name: APP_NAME,
  description: "Tamper-proof consent registry for AI training data",
  url: typeof window === "undefined" ? "https://localhost" : window.location.origin,
  icons: [],
};

export const wagmiConfig = createConfig({
  chains: [env.chain],
  connectors: [
    // Generic fallback for browsers whose wallet doesn't announce itself via EIP-6963.
    // Wallets that do (MetaMask, Rabby, Rainbow, ...) are discovered automatically.
    injected({ shimDisconnect: true }),
    // The contracts verify signatures with ECDSA only, so smart wallets can't sign
    // for them. The Coinbase Wallet app and extension use EOAs.
    coinbaseWallet({ appName: APP_NAME, preference: { options: "eoaOnly" } }),
    // The QR code is rendered inside our own wallet drawer, hence showQrModal: false.
    ...(env.walletConnectProjectId
      ? [walletConnect({ projectId: env.walletConnectProjectId, showQrModal: false, metadata })]
      : []),
  ],
  multiInjectedProviderDiscovery: true,
  ssr: true,
  storage: createStorage({
    storage: typeof window === "undefined" ? undefined : window.localStorage,
    key: "consent-ledger.wagmi",
  }),
  transports: {
    [env.chain.id]: http(env.rpcUrl),
  } as Record<(typeof env.chain)["id"], ReturnType<typeof http>>,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
