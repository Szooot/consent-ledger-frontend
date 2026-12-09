"use client";

import { ArrowUpRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { RelativeTime } from "@/components/ui/relative-time";
import { env, explorerUrl } from "@/config/env";
import { useIndexerStatus } from "@/hooks/use-ledger";
import { useNow } from "@/hooks/use-now";
import { type LocalActivity, type LocalActivityKind, useLocalActivity } from "@/lib/activity";
import { TxLink } from "./links";

/** Entries without a block number count as pending for this long. */
const FALLBACK_WINDOW_MS = 20 * 60_000;

interface Filter {
  account: string | undefined;
  datasetId?: string;
  consentId?: string;
  kinds?: LocalActivityKind[];
}

/**
 * Actions relayed from this browser whose block the indexer hasn't reached yet.
 * The indexer only reads finalized blocks, ~15 minutes after the transaction.
 */
export function usePendingIndexing({ account, datasetId, consentId, kinds }: Filter) {
  const entries = useLocalActivity(account);
  const indexer = useIndexerStatus();
  const now = useNow();
  const indexedBlock = indexer.data?.indexedBlock;

  return useMemo(
    () =>
      entries.filter((entry) => {
        if (!entry.txHash) return false;
        if (kinds && !kinds.includes(entry.kind)) return false;
        if (datasetId && entry.datasetId !== datasetId) return false;
        if (consentId && entry.consentId?.toLowerCase() !== consentId.toLowerCase()) return false;
        if (entry.blockNumber && indexedBlock) {
          return BigInt(entry.blockNumber) > BigInt(indexedBlock);
        }
        return now === 0 || now - entry.createdAt < FALLBACK_WINDOW_MS;
      }),
    [entries, kinds, datasetId, consentId, indexedBlock, now],
  );
}

export function PendingIndexing(props: Filter & { className?: string }) {
  const pending = usePendingIndexing(props);
  if (pending.length === 0) return null;

  return (
    <section className={props.className}>
      <div className="space-y-3 rounded-[20px] border border-dashed border-accent-1/40 bg-accent-2 p-4 text-sm">
        <div className="flex items-start gap-2">
          <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-accent-1" />
          <div>
            <p className="font-semibold">Pending indexing</p>
            <p className="text-neutral-2">
              Confirmed on-chain. Lists come from an indexer that only reads finalized blocks, so
              these show up in about 15 minutes.
            </p>
          </div>
        </div>
        <ul className="divide-y divide-line rounded-2xl bg-surface-1">
          {pending.map((entry) => (
            <PendingRow key={entry.id} entry={entry} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function PendingRow({ entry }: { entry: LocalActivity }) {
  const url = entry.txHash ? explorerUrl(`/tx/${entry.txHash}`) : undefined;

  return (
    <li className="flex flex-col gap-1 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="truncate font-medium">
          {entry.href ? (
            <Link href={entry.href} className="hover:text-accent-1">
              {entry.title}
            </Link>
          ) : (
            entry.title
          )}
        </p>
        <p className="truncate text-xs text-neutral-2">
          {entry.description && <>{entry.description} · </>}
          <RelativeTime value={new Date(entry.createdAt)} />
          {entry.blockNumber && <> · block {entry.blockNumber}</>}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3 text-xs">
        {entry.txHash && <TxLink hash={entry.txHash} />}
        {url && (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 font-medium text-accent-1"
          >
            View on {env.chain.blockExplorers?.default.name ?? "explorer"}
            <ArrowUpRight className="size-3" />
          </a>
        )}
      </div>
    </li>
  );
}
