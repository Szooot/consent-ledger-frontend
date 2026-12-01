"use client";

import { AlertTriangle } from "lucide-react";
import { useConnection, useEnsName } from "wagmi";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { env } from "@/config/env";
import { useIsClient } from "@/hooks/use-is-client";
import { shortAddress } from "@/lib/format";
import { useSession } from "@/providers/session";
import { useWalletDrawer } from "@/providers/wallet-drawer";
import { AddressAvatar } from "./address-avatar";

const hasEns = Boolean(env.chain.contracts && "ensUniversalResolver" in env.chain.contracts);

export function ConnectButton() {
  const isClient = useIsClient();
  const { address, status, chainId } = useConnection();
  const { status: sessionStatus } = useSession();
  const { open } = useWalletDrawer();
  const ensName = useEnsName({ address, chainId: env.chain.id, query: { enabled: hasEns } });

  if (!isClient || status === "reconnecting") {
    return <Skeleton className="h-10 w-32 rounded-full" />;
  }

  if (!address) {
    return (
      <Button variant="accent-soft" onClick={() => open("connect")} loading={status === "connecting"}>
        Connect
      </Button>
    );
  }

  const wrongNetwork = chainId !== env.chain.id;

  return (
    <button
      type="button"
      onClick={() => open("account")}
      className="relative flex h-10 items-center gap-2 rounded-full py-1 pr-3.5 pl-1 font-semibold transition-colors hover:bg-surface-3"
    >
      <span className="relative">
        <AddressAvatar address={address} size={32} />
        {sessionStatus !== "authenticated" && (
          <span
            className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-surface-1 bg-accent-1"
            title="Not signed in"
          />
        )}
      </span>
      <span className="hidden text-[15px] sm:inline">{ensName.data ?? shortAddress(address)}</span>
      {wrongNetwork && <AlertTriangle className="size-4 text-warning" aria-label="Wrong network" />}
    </button>
  );
}
