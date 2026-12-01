"use client";

import { Info } from "lucide-react";
import { RelativeTime } from "@/components/ui/relative-time";
import { useIndexerStatus } from "@/hooks/use-ledger";

export function IndexerNotice() {
  const status = useIndexerStatus();

  if (status.isError) {
    return (
      <p className="flex items-start gap-2 rounded-2xl bg-critical-2 px-4 py-3 text-sm text-critical">
        <Info className="mt-0.5 size-4 shrink-0" />
        Can&apos;t reach the Consent Ledger API. Lists may be empty; on-chain data still loads.
      </p>
    );
  }

  if (!status.data) return null;

  return (
    <p className="flex items-start gap-2 text-xs text-neutral-3">
      <Info className="mt-0.5 size-3.5 shrink-0" />
      <span>
        Lists come from the indexer, synced to finalized block {status.data.indexedBlock} (
        <RelativeTime value={status.data.indexedAt} />)
        . New actions appear after finalization, ~15 minutes.
      </span>
    </p>
  );
}
