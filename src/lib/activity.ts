import { useMemo } from "react";
import { type Hex } from "viem";
import { createLocalStore } from "./local-store";

/**
 * Actions taken in this browser, shown in the wallet drawer (like the activity
 * tab in DEX wallets) and used to show datasets that the indexer hasn't picked
 * up yet — it only indexes finalized blocks, which takes ~15 minutes.
 */
export type LocalActivityKind =
  | "register"
  | "update"
  | "delete"
  | "grant"
  | "revoke"
  | "access";

export interface LocalActivity {
  id: string;
  account: string;
  kind: LocalActivityKind;
  title: string;
  description?: string;
  txHash?: Hex;
  /** Block of the relayed transaction, compared with the indexer's finalized block. */
  blockNumber?: string;
  href?: string;
  datasetId?: string;
  consentId?: string;
  createdAt: number;
}

const MAX_ENTRIES = 50;

const store = createLocalStore<LocalActivity[]>("consent-ledger.activity", []);

export function addLocalActivity(entry: Omit<LocalActivity, "id" | "createdAt" | "account"> & {
  account: string;
}) {
  store.update((entries) =>
    [
      {
        ...entry,
        account: entry.account.toLowerCase(),
        id: crypto.randomUUID(),
        createdAt: Date.now(),
      },
      ...entries,
    ].slice(0, MAX_ENTRIES),
  );
}

export function clearLocalActivity(account: string) {
  store.update((entries) => entries.filter((e) => e.account !== account.toLowerCase()));
}

export function useLocalActivity(account: string | undefined) {
  const entries = store.useValue();
  return useMemo(
    () => (account ? entries.filter((e) => e.account === account.toLowerCase()) : []),
    [entries, account],
  );
}
