"use client";

import { useNow } from "@/hooks/use-now";
import { formatDateTime, formatRelative } from "@/lib/format";

export function RelativeTime({
  value,
  className,
}: {
  value: string | Date | number | null | undefined;
  className?: string;
}) {
  const now = useNow();
  if (value === null || value === undefined) return <span className={className}>—</span>;

  const date = new Date(value);
  return (
    <time dateTime={date.toISOString()} title={formatDateTime(date)} className={className}>
      {now === 0 ? formatDateTime(date) : formatRelative(date, now)}
    </time>
  );
}
