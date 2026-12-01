"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getAddress, isAddress } from "viem";
import { cn } from "@/lib/cn";

/** Accepts a dataset id, an address or a consent id and routes to its page. */
export function resolveSearch(raw: string): string | null {
  const value = raw.trim().replace(/^#/, "");
  if (/^\d{1,78}$/.test(value)) return `/datasets/${BigInt(value).toString()}`;
  if (isAddress(value)) return `/address/${getAddress(value)}`;
  if (/^0x[0-9a-fA-F]{64}$/.test(value)) return `/consents/${value.toLowerCase()}`;
  return null;
}

export function SearchBar({ className }: { className?: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      className={cn("relative", className)}
      onSubmit={(event) => {
        event.preventDefault();
        const target = resolveSearch(value);
        if (!target) {
          setInvalid(true);
          return;
        }
        setValue("");
        inputRef.current?.blur();
        router.push(target);
      }}
    >
      <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-neutral-3" />
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setInvalid(false);
        }}
        placeholder="Search dataset id, address or consent id"
        className={cn(
          "h-10 w-full rounded-full border bg-surface-2 pr-10 pl-10 text-sm outline-none transition-colors placeholder:text-neutral-3 focus:bg-surface-1",
          invalid ? "border-critical/60" : "border-line focus:border-line-strong",
        )}
      />
      <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-line px-1.5 text-xs text-neutral-3 md:block">
        /
      </kbd>
    </form>
  );
}
