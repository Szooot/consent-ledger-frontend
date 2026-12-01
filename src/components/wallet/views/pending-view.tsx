"use client";

import { AlertCircle } from "lucide-react";
import { type Connector } from "wagmi";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { ConnectorIcon } from "../connector-icon";
import { DrawerHeader } from "./drawer-header";

export function describeConnectError(error: Error | null) {
  if (!error) return null;
  const message = error.message;
  if (/rejected|denied|cancel/i.test(message)) return "Connection request was rejected.";
  if (/already pending|already processing/i.test(message)) {
    return "A request is already open in your wallet. Check the wallet popup.";
  }
  if (/not found|not installed|provider/i.test(message)) return "This wallet isn't available.";
  return message.split("\n")[0];
}

export function PendingView({
  connector,
  error,
  onRetry,
  onBack,
}: {
  connector: Connector;
  error: Error | null;
  onRetry: () => void;
  onBack: () => void;
}) {
  const errorMessage = describeConnectError(error);

  return (
    <>
      <DrawerHeader onBack={onBack} />
      <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-16 text-center">
        <div className="relative flex size-24 items-center justify-center">
          <span
            className={cn(
              "absolute inset-0 rounded-[28px] border-2",
              errorMessage
                ? "border-critical/40"
                : "animate-spin border-accent-1/20 border-t-accent-1 [animation-duration:1.2s]",
            )}
          />
          <ConnectorIcon
            id={connector.id}
            icon={connector.icon}
            name={connector.name}
            className="size-16 rounded-2xl"
          />
        </div>

        {errorMessage ? (
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-2 text-critical">
              <AlertCircle className="size-5" />
              <p className="font-semibold">Couldn&apos;t connect</p>
            </div>
            <p className="text-sm text-neutral-2">{errorMessage}</p>
            <Button variant="accent-soft" onClick={onRetry}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <p className="text-lg font-semibold">Opening {connector.name}</p>
            <p className="text-sm text-neutral-2">Approve the connection in your wallet</p>
          </div>
        )}
      </div>
    </>
  );
}
