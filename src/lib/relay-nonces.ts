import { useSyncExternalStore } from "react";
import { type Address } from "viem";
import { createLocalStore } from "./local-store";

/**
 * Both contracts use one sequential nonce per owner. The nonce is read
 * client-side, so two signatures made before the first transaction lands (or
 * read from an RPC node that lags behind) would carry the same nonce and the
 * second one would be rejected. Two guards prevent that:
 * - one relay at a time per contract and owner in this tab,
 * - the last nonce used per contract and owner is remembered (shared across
 *   tabs via localStorage), and the next signature uses at least that + 1.
 */
export type NonceScope = "registry" | "consent";

const usedNonces = createLocalStore<Record<string, string>>("consent-ledger.nonces", {});

const pending = new Set<string>();
const listeners = new Set<() => void>();
let pendingVersion = 0;

function key(scope: NonceScope, owner: Address) {
  return `${scope}:${owner.toLowerCase()}`;
}

function notify() {
  pendingVersion += 1;
  listeners.forEach((listener) => listener());
}

export class RelayBusyError extends Error {
  constructor() {
    super("Another signed action from this wallet is still being recorded. Wait until it finishes, then try again.");
    this.name = "RelayBusyError";
  }
}

/** Marks a relay as in flight; returns the release function. */
export function acquireRelay(scope: NonceScope, owner: Address): () => void {
  const id = key(scope, owner);
  if (pending.has(id)) throw new RelayBusyError();
  pending.add(id);
  notify();
  return () => {
    pending.delete(id);
    notify();
  };
}

export function nextNonce(scope: NonceScope, owner: Address, onchain: bigint): bigint {
  const used = usedNonces.read()[key(scope, owner)];
  return used !== undefined && BigInt(used) >= onchain ? BigInt(used) + 1n : onchain;
}

export function markNonceUsed(scope: NonceScope, owner: Address, nonce: bigint) {
  usedNonces.update((all) => ({ ...all, [key(scope, owner)]: nonce.toString() }));
}

/** Drops the local guess, so the next signature uses the on-chain nonce again. */
export function forgetNonce(scope: NonceScope, owner: Address) {
  usedNonces.update((all) => {
    const next = { ...all };
    delete next[key(scope, owner)];
    return next;
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True while any signed action is being relayed from this tab. */
export function useRelayPending() {
  useSyncExternalStore(subscribe, () => pendingVersion, () => 0);
  return pending.size > 0;
}
