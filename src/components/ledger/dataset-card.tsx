import { KeyRound, Loader2 } from "lucide-react";
import Link from "next/link";
import { type Consent, type Dataset, type Usage } from "@/lib/api";
import { CATEGORY_META, type Category } from "@/lib/categories";
import { cn } from "@/lib/cn";
import { formatDate, shortHash } from "@/lib/format";
import { CategoryBadge, DatasetStatusBadge } from "./badges";

/** Per-dataset totals; the API doesn't return them, so views count them from consent and usage lists. */
export interface DatasetCounts {
  activeConsents: number;
  consents: number;
  uses: number;
}

export function DatasetCard({
  dataset,
  counts,
  showKeyWarning,
}: {
  dataset: Dataset;
  counts?: DatasetCounts;
  showKeyWarning?: boolean;
}) {
  return (
    <Link
      href={`/datasets/${dataset.datasetId}`}
      className={cn(
        "group flex flex-col gap-4 rounded-[20px] border border-line bg-surface-1 p-5 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:shadow-drawer",
        !dataset.active && "opacity-70",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-surface-2 text-xl">
            {CATEGORY_META[dataset.category].emoji}
          </span>
          <div>
            <p className="font-semibold">Dataset #{dataset.datasetId}</p>
            <p className="text-xs text-neutral-3">Registered {formatDate(dataset.createdAt)}</p>
          </div>
        </div>
        <DatasetStatusBadge active={dataset.active} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CategoryBadge category={dataset.category} />
        <span className="font-mono text-xs text-neutral-3">{shortHash(dataset.cidDigest)}</span>
      </div>

      {counts && (
        <div className="grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
          <Metric label="Active consents" value={counts.activeConsents} />
          <Metric label="All consents" value={counts.consents} />
          <Metric label="Uses" value={counts.uses} />
        </div>
      )}

      {showKeyWarning && dataset.active && !dataset.hasKey && (
        <p className="flex items-center gap-2 rounded-xl bg-warning-2 px-3 py-2 text-xs text-warning">
          <KeyRound className="size-3.5" /> No key stored — companies can&apos;t access this file
        </p>
      )}
    </Link>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-lg font-semibold">{value}</p>
      <p className="text-[11px] text-neutral-3">{label}</p>
    </div>
  );
}

/** A dataset registered from this browser that the indexer hasn't reached yet. */
export function PendingDatasetCard({
  datasetId,
  category,
}: {
  datasetId: string;
  category?: Category;
}) {
  return (
    <Link
      href={`/datasets/${datasetId}`}
      className="flex flex-col justify-between gap-4 rounded-[20px] border border-dashed border-accent-1/40 bg-accent-2 p-5"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-surface-1 text-xl">
          {category ? CATEGORY_META[category].emoji : "📦"}
        </span>
        <div>
          <p className="font-semibold">Dataset #{datasetId}</p>
          <p className="flex items-center gap-1.5 text-xs text-neutral-2">
            <Loader2 className="size-3 animate-spin" /> Confirmed on-chain, waiting for indexer
          </p>
        </div>
      </div>
      <p className="text-xs text-neutral-2">
        The indexer only reads finalized blocks, so it shows up in lists after ~15 minutes. You
        can already open it and grant consents.
      </p>
    </Link>
  );
}

/** Counts per dataset id from the consents and usages already loaded for a view. */
export function countByDataset(consents: Consent[] = [], usages: Usage[] = []) {
  const counts = new Map<string, DatasetCounts>();
  const get = (id: string) => {
    let entry = counts.get(id);
    if (!entry) counts.set(id, (entry = { activeConsents: 0, consents: 0, uses: 0 }));
    return entry;
  };
  for (const consent of consents) {
    const entry = get(consent.datasetId);
    entry.consents += 1;
    if (consent.status === "Valid") entry.activeConsents += 1;
  }
  for (const usage of usages) get(usage.datasetId).uses += 1;
  return counts;
}

export const NO_COUNTS: DatasetCounts = { activeConsents: 0, consents: 0, uses: 0 };
