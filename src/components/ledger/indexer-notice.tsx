"use client";

import { Info } from "lucide-react";
import { RelativeTime } from "@/components/ui/relative-time";
import { useStats } from "@/hooks/use-ledger";

export function IndexerNotice() {
  const stats = useStats();

  if (stats.isError) {
    return (
      <p className="flex items-start gap-2 rounded-2xl bg-critical-2 px-4 py-3 text-sm text-critical">
        <Info className="mt-0.5 size-4 shrink-0" />
        Can&apos;t reach the Consent Ledger API. Lists may be empty; on-chain data still loads.
      </p>
    );
  }

  if (!stats.data?.indexedBlock) return null;

  return (
    <p className="flex items-start gap-2 text-xs text-neutral-3">
      <Info className="mt-0.5 size-3.5 shrink-0" />
      <span>
        Lists come from the indexer, synced to finalized block {stats.data.indexedBlock}
        {stats.data.indexedAt && (
          <>
            {" ("}
            <RelativeTime value={stats.data.indexedAt} />)
          </>
        )}
        . New actions appear after finalization, ~15 minutes.
      </span>
    </p>
  );
}
