import { ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import { type ConsentStatus } from "@/lib/api";
import { type Category, CATEGORY_META } from "@/lib/categories";
import { cn } from "@/lib/cn";

export function CategoryBadge({ category, className }: { category: Category; className?: string }) {
  const meta = CATEGORY_META[category];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-surface-3 px-2.5 py-0.5 text-xs font-semibold text-neutral-2",
        className,
      )}
      title={meta.sensitive ? "Special category of personal data (GDPR Art. 9)" : meta.hint}
    >
      <span aria-hidden>{meta.emoji}</span>
      {category}
      {meta.sensitive && <ShieldAlert className="size-3 text-warning" aria-label="Sensitive" />}
    </span>
  );
}

const STATUS: Record<ConsentStatus, { label: string; tone: "success" | "neutral" | "critical" | "warning" }> = {
  active: { label: "Active", tone: "success" },
  expired: { label: "Expired", tone: "neutral" },
  revoked: { label: "Revoked", tone: "critical" },
  datasetDeleted: { label: "Dataset deleted", tone: "warning" },
};

export function ConsentStatusBadge({ status }: { status: ConsentStatus }) {
  const { label, tone } = STATUS[status];
  return (
    <Badge tone={tone} dot>
      {label}
    </Badge>
  );
}

export function DatasetStatusBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge tone="success" dot>
      Active
    </Badge>
  ) : (
    <Badge tone="critical" dot>
      Deleted
    </Badge>
  );
}
