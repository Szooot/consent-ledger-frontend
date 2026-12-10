"use client";

import { Check, Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { describeConnectError } from "./pending-view";
import { DrawerHeader } from "./drawer-header";

export function WalletConnectView({
  uri,
  error,
  onRetry,
  onBack,
}: {
  uri: string | null;
  error: Error | null;
  onRetry: () => void;
  onBack: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const errorMessage = describeConnectError(error);

  return (
    <>
      <DrawerHeader title="Scan with your phone" onBack={onBack} />
      <div className="flex flex-1 flex-col items-center gap-5 px-6 pt-2 pb-8">
        <div className="relative flex aspect-square w-full items-center justify-center rounded-[24px] border border-line bg-white p-5">
          {uri && !errorMessage ? (
            <QRCodeSVG
              value={uri}
              size={512}
              level="M"
              bgColor="#ffffff"
              fgColor="#131313"
              className="size-full"
              imageSettings={{
                src: "data:image/svg+xml;utf8," + encodeURIComponent(LOGO),
                height: 64,
                width: 64,
                excavate: true,
              }}
            />
          ) : errorMessage ? (
            <div className="space-y-4 text-center">
              <p className="text-sm text-neutral-2">{errorMessage}</p>
              <Button variant="accent-soft" onClick={onRetry}>
                New QR code
              </Button>
            </div>
          ) : (
            <Skeleton className="size-full rounded-2xl" />
          )}
        </div>

        <p className="text-center text-sm text-neutral-2">
          Open a WalletConnect-compatible wallet on your phone and scan the code.
        </p>

        <Button
          variant="secondary"
          disabled={!uri}
          onClick={async () => {
            if (!uri) return;
            await navigator.clipboard.writeText(uri);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? "Copied" : "Copy link"}
        </Button>
      </div>
    </>
  );
}

const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#12141C"/><path d="M32 9 L50 15.5 V30.5 C50 43 42.5 50.5 32 55 C21.5 50.5 14 43 14 30.5 V15.5 Z" fill="none" stroke="#fff" stroke-width="4.5" stroke-linejoin="round"/><circle cx="32" cy="25" r="5.5" fill="none" stroke="#FF37C7" stroke-width="4.5"/><path d="M32 30.5 V45 M32 39 H37.5 M32 45 H36.5" fill="none" stroke="#FF37C7" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
