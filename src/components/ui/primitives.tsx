"use client";

import { Check, Copy, Loader2 } from "lucide-react";
import { type ComponentProps, type ReactNode, useState } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-[20px] border border-line bg-surface-1 p-5", className)}
      {...props}
    />
  );
}

type Tone = "neutral" | "success" | "warning" | "critical" | "accent";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-3 text-neutral-2",
  success: "bg-success-2 text-success",
  warning: "bg-warning-2 text-warning",
  critical: "bg-critical-2 text-critical",
  accent: "bg-accent-2 text-accent-1",
};

export function Badge({
  tone = "neutral",
  className,
  dot,
  children,
  ...props
}: ComponentProps<"span"> & { tone?: Tone; dot?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        tones[tone],
        className,
      )}
      {...props}
    >
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-surface-3", className)} />;
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("size-5 animate-spin text-neutral-2", className)} />;
}

export function CopyButton({
  value,
  label,
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async (event) => {
        event.preventDefault();
        event.stopPropagation();
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className={cn(
        "inline-flex items-center gap-1 rounded-md p-1 text-neutral-3 transition-colors hover:text-neutral-1",
        className,
      )}
      aria-label={label ?? "Copy"}
      title={copied ? "Copied" : (label ?? "Copy")}
    >
      {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
    </button>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-[20px] border border-dashed border-line-strong px-6 py-14 text-center",
        className,
      )}
    >
      {icon && (
        <div className="flex size-12 items-center justify-center rounded-2xl bg-accent-2 text-accent-1">
          {icon}
        </div>
      )}
      <div className="space-y-1">
        <p className="font-semibold">{title}</p>
        {description && <p className="max-w-sm text-sm text-neutral-2">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium text-neutral-2">{label}</span>
      {children}
      {error ? (
        <span className="block text-xs text-critical">{error}</span>
      ) : (
        hint && <span className="block text-xs text-neutral-3">{hint}</span>
      )}
    </label>
  );
}

const inputClasses =
  "w-full rounded-2xl border border-line bg-surface-2 px-4 py-3 text-[15px] text-neutral-1 outline-none transition-colors placeholder:text-neutral-3 focus:border-accent-1/60 focus:bg-surface-1 disabled:opacity-60";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(inputClasses, className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(inputClasses, "min-h-24 resize-y", className)} {...props} />;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode; count?: number }[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex rounded-full border border-line bg-surface-2 p-1 text-sm",
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-colors",
            value === option.value
              ? "bg-surface-1 text-neutral-1 shadow-sm ring-1 ring-line"
              : "text-neutral-2 hover:text-neutral-1",
          )}
        >
          {option.label}
          {option.count !== undefined && (
            <span className="text-xs text-neutral-3">{option.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Stat({
  label,
  value,
  loading,
  className,
}: {
  label: string;
  value: ReactNode;
  loading?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("rounded-[20px] bg-surface-2 p-5", className)}>
      <p className="text-sm text-neutral-2">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-8 w-20" />
      ) : (
        <p className="mt-1 text-3xl font-semibold tracking-tight">{value}</p>
      )}
    </div>
  );
}

export function KeyValue({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 py-3 text-sm", className)}>
      <span className="shrink-0 text-neutral-2">{label}</span>
      <span className="min-w-0 text-right font-medium break-all">{children}</span>
    </div>
  );
}
