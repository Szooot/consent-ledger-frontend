import { FilePlus2, KeyRound, RefreshCw, ShieldCheck, ShieldOff, Trash2 } from "lucide-react";
import Link from "next/link";
import { type ReactNode } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { type ActivityItem, type ActivityType } from "@/lib/api";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { RelativeTime } from "@/components/ui/relative-time";
import { AddressLink, TxLink } from "./links";

const TYPES: Record<ActivityType, { icon: ReactNode; className: string; verb: string }> = {
  Registered: { icon: <FilePlus2 className="size-4" />, className: "bg-accent-2 text-accent-1", verb: "Dataset registered" },
  Updated: { icon: <RefreshCw className="size-4" />, className: "bg-surface-3 text-neutral-2", verb: "File replaced" },
  Deleted: { icon: <Trash2 className="size-4" />, className: "bg-critical-2 text-critical", verb: "Dataset deleted" },
  Granted: { icon: <ShieldCheck className="size-4" />, className: "bg-success-2 text-success", verb: "Consent granted" },
  Revoked: { icon: <ShieldOff className="size-4" />, className: "bg-critical-2 text-critical", verb: "Consent revoked" },
  Used: { icon: <KeyRound className="size-4" />, className: "bg-warning-2 text-warning", verb: "Data accessed" },
};

export function ActivityFeed({
  items,
  loading,
  showDataset = true,
  emptyLabel = "No activity yet",
}: {
  items: ActivityItem[] | undefined;
  loading?: boolean;
  showDataset?: boolean;
  emptyLabel?: string;
}) {
  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
    );
  }

  if (!items?.length) {
    return <p className="rounded-2xl bg-surface-2 px-4 py-8 text-center text-sm text-neutral-3">{emptyLabel}</p>;
  }

  return (
    <ol className="relative space-y-1">
      {items.map((item) => {
        const meta = TYPES[item.type];
        return (
          <li
            key={`${item.blockNumber}-${item.logIndex}`}
            className="flex gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-surface-2"
          >
            <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", meta.className)}>
              {meta.icon}
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                <span className="font-semibold">{meta.verb}</span>
                {showDataset && (
                  <Link href={`/datasets/${item.datasetId}`} className="text-neutral-2 hover:text-accent-1">
                    #{item.datasetId}
                  </Link>
                )}
                {item.category && <span className="text-xs text-neutral-3">{item.category}</span>}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-2">
                {item.grantee && (
                  <span className="inline-flex items-center gap-1">
                    {item.kind === "usage" ? "by" : "to"}
                    <AddressLink address={item.grantee} company={item.granteeCompany} />
                  </span>
                )}
                {item.purposeText && (
                  <span className="max-w-[260px] truncate" title={item.purposeText}>
                    “{item.purposeText}”
                  </span>
                )}
                {item.type === "Granted" && item.expiresAt && <span>until {formatDate(item.expiresAt)}</span>}
                {item.type === "Registered" && item.owner && (
                  <span className="inline-flex items-center gap-1">
                    by <AddressLink address={item.owner} />
                  </span>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-neutral-3">
              <RelativeTime value={item.timestamp} />
              <TxLink hash={item.transactionHash} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
