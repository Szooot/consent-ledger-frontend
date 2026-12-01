"use client";

import { Check, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { useIsClient } from "@/hooks/use-is-client";
import { IconButton } from "./button";
import { Spinner } from "./primitives";

export function Modal({
  open,
  onClose,
  title,
  children,
  className,
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  /** False while an action that must not be interrupted is running. */
  dismissible?: boolean;
}) {
  const isClient = useIsClient();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && dismissible) onClose();
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, dismissible]);

  if (!isClient) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
          <motion.div
            className="absolute inset-0 bg-backdrop backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => dismissible && onClose()}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            className={cn(
              "relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] border border-line bg-surface-1 shadow-drawer sm:max-w-[440px] sm:rounded-[28px]",
              className,
            )}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ type: "spring", damping: 30, stiffness: 380 }}
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <h2 className="text-lg font-semibold">{title}</h2>
              <IconButton onClick={onClose} disabled={!dismissible} aria-label="Close">
                <X className="size-5" />
              </IconButton>
            </div>
            <div className="scrollbar-thin overflow-y-auto px-5 pb-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export type StepState = "pending" | "active" | "done" | "error";

export function Steps({
  steps,
}: {
  steps: { label: string; description?: ReactNode; state: StepState }[];
}) {
  return (
    <ol className="space-y-1">
      {steps.map((step, index) => (
        <li
          key={step.label}
          className={cn(
            "flex gap-3 rounded-2xl px-3 py-2.5 transition-colors",
            step.state === "active" && "bg-surface-2",
          )}
        >
          <span
            className={cn(
              "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
              step.state === "done" && "bg-success-2 text-success",
              step.state === "active" && "bg-accent-2 text-accent-1",
              step.state === "pending" && "bg-surface-3 text-neutral-3",
              step.state === "error" && "bg-critical-2 text-critical",
            )}
          >
            {step.state === "done" ? (
              <Check className="size-3.5" />
            ) : step.state === "active" ? (
              <Spinner className="size-3.5 text-accent-1" />
            ) : step.state === "error" ? (
              <X className="size-3.5" />
            ) : (
              index + 1
            )}
          </span>
          <div className="min-w-0">
            <p
              className={cn(
                "text-sm font-medium",
                step.state === "pending" ? "text-neutral-3" : "text-neutral-1",
              )}
            >
              {step.label}
            </p>
            {step.description && (
              <p className="mt-0.5 text-xs break-words text-neutral-2">{step.description}</p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
