import { type Hex } from "viem";
import { purposeHash } from "./eip712";

/**
 * Purposes of the mock consents created directly on-chain, which the backend
 * never received as text. Matched by their keccak256 hash.
 */
const KNOWN_PURPOSES = [
  "Train customer support assistant v1",
  "Fine-tune clinical notes summarizer",
  "Evaluate fraud detection model",
  "Academic research on dataset bias",
];

const BY_HASH = new Map(KNOWN_PURPOSES.map((text) => [purposeHash(text).toLowerCase(), text]));

export function knownPurpose(purpose: Hex): string | null {
  return BY_HASH.get(purpose.toLowerCase()) ?? null;
}

export function withPurposeText<T extends { purpose: Hex; purposeText: string | null }>(item: T): T {
  return item.purposeText ? item : { ...item, purposeText: knownPurpose(item.purpose) };
}
