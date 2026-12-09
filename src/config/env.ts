import { type Address, getAddress, isAddress } from "viem";
import { foundry, mainnet, sepolia } from "viem/chains";

const SUPPORTED_CHAINS = [sepolia, mainnet, foundry] as const;

function address(name: string, value: string | undefined): Address {
  if (!value || !isAddress(value)) {
    throw new Error(`${name} must be a valid EVM address, got "${value ?? ""}"`);
  }
  return getAddress(value);
}

function optional(value: string | undefined) {
  return value && value.trim() !== "" ? value.trim() : undefined;
}

const isProduction = process.env.NODE_ENV === "production";

/** Required in production builds; falls back to a local default only in development. */
function url(name: string, value: string | undefined, devFallback: string) {
  const resolved = optional(value) ?? (isProduction ? undefined : devFallback);
  if (!resolved) {
    throw new Error(`${name} is required in production builds (NEXT_PUBLIC_* values are inlined at build time)`);
  }
  try {
    new URL(resolved);
  } catch {
    throw new Error(`${name} must be an absolute URL, got "${resolved}"`);
  }
  return resolved.replace(/\/$/, "");
}

// NEXT_PUBLIC_* variables are inlined at build time, so each one has to be
// referenced by its full name.
const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? sepolia.id);
const chain = SUPPORTED_CHAINS.find((candidate) => candidate.id === chainId);

if (!chain) {
  throw new Error(`Unsupported NEXT_PUBLIC_CHAIN_ID "${chainId}"`);
}

export const env = {
  apiUrl: url("NEXT_PUBLIC_API_URL", process.env.NEXT_PUBLIC_API_URL, "http://localhost:3000"),
  appUrl: url("NEXT_PUBLIC_APP_URL", process.env.NEXT_PUBLIC_APP_URL, "http://localhost:3001"),
  chain,
  rpcUrl: optional(process.env.NEXT_PUBLIC_RPC_URL),
  walletConnectProjectId: optional(process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID),
  ipfsGatewayUrl: url("NEXT_PUBLIC_IPFS_GATEWAY_URL", process.env.NEXT_PUBLIC_IPFS_GATEWAY_URL, "https://ipfs.io"),
  contracts: {
    datasetRegistry: address(
      "NEXT_PUBLIC_DATASET_REGISTRY_ADDRESS",
      process.env.NEXT_PUBLIC_DATASET_REGISTRY_ADDRESS,
    ),
    consentManager: address(
      "NEXT_PUBLIC_CONSENT_MANAGER_ADDRESS",
      process.env.NEXT_PUBLIC_CONSENT_MANAGER_ADDRESS,
    ),
    usageLog: address("NEXT_PUBLIC_USAGE_LOG_ADDRESS", process.env.NEXT_PUBLIC_USAGE_LOG_ADDRESS),
  },
} as const;

export function explorerUrl(path: `/${"tx" | "address" | "block"}/${string}`) {
  const base = env.chain.blockExplorers?.default.url;
  return base ? `${base}${path}` : undefined;
}
