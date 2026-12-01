"use client";

import { FileLock2, UploadCloud, X } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { MAX_FILE_SIZE } from "@/lib/crypto";
import { formatBytes } from "@/lib/format";

export function FilePicker({
  file,
  onChange,
  disabled,
}: {
  file: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function accept(candidate: File | undefined) {
    if (!candidate) return;
    if (candidate.size > MAX_FILE_SIZE) {
      setError(`Files up to ${formatBytes(MAX_FILE_SIZE)} are supported`);
      return;
    }
    if (candidate.size === 0) {
      setError("The file is empty");
      return;
    }
    setError(null);
    onChange(candidate);
  }

  if (file) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 p-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-accent-2 text-accent-1">
          <FileLock2 className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{file.name}</p>
          <p className="text-xs text-neutral-3">{formatBytes(file.size)} · encrypted in your browser</p>
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="rounded-full p-1.5 text-neutral-3 hover:bg-surface-3 hover:text-neutral-1"
            aria-label="Remove file"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          accept(event.dataTransfer.files[0]);
        }}
        className={cn(
          "flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors",
          dragging ? "border-accent-1 bg-accent-2" : "border-line-strong hover:border-accent-1/60 hover:bg-surface-2",
        )}
      >
        <UploadCloud className="size-7 text-accent-1" />
        <span className="text-sm font-medium">Drop a file or click to choose</span>
        <span className="text-xs text-neutral-3">
          Up to {formatBytes(MAX_FILE_SIZE)}. It&apos;s encrypted before it leaves your device.
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(event) => {
          accept(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {error && <p className="mt-1.5 text-xs text-critical">{error}</p>}
    </div>
  );
}
