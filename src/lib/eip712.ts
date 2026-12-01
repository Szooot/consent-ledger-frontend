import { type Hex, keccak256, stringToBytes } from "viem";
import { env } from "@/config/env";

/**
 * EIP-712 messages signed by the dataset owner. Names, versions and field order
 * must match the typehashes in consent-ledger/src/DatasetRegistry.sol and
 * ConsentManager.sol; the backend relayer submits the signatures on-chain.
 */
export const datasetRegistryDomain = {
  name: "DatasetRegistry",
  version: "1",
  chainId: env.chain.id,
  verifyingContract: env.contracts.datasetRegistry,
} as const;

export const consentManagerDomain = {
  name: "ConsentManager",
  version: "1",
  chainId: env.chain.id,
  verifyingContract: env.contracts.consentManager,
} as const;

export const datasetRegistryTypes = {
  RegisterDataset: [
    { name: "owner", type: "address" },
    { name: "cidDigest", type: "bytes32" },
    { name: "category", type: "uint8" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  UpdateDataset: [
    { name: "datasetId", type: "uint256" },
    { name: "cidDigest", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  DeleteDataset: [
    { name: "datasetId", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export const consentManagerTypes = {
  GrantConsent: [
    { name: "datasetId", type: "uint256" },
    { name: "grantee", type: "address" },
    { name: "purpose", type: "bytes32" },
    { name: "expiresAt", type: "uint64" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
  RevokeConsent: [
    { name: "datasetId", type: "uint256" },
    { name: "grantee", type: "address" },
    { name: "purpose", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

/** How long a signature stays valid; the relayer submits it right away. */
const SIGNATURE_TTL_S = 30 * 60;

export function signatureDeadline() {
  return BigInt(Math.floor(Date.now() / 1000) + SIGNATURE_TTL_S);
}

/** Same hash the backend checks: keccak256 of the UTF-8 purpose text. */
export function purposeHash(text: string): Hex {
  return keccak256(stringToBytes(text));
}
