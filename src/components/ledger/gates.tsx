"use client";

import { Lock, Wallet } from "lucide-react";
import { type ReactNode } from "react";
import { useConnection } from "wagmi";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { useIsClient } from "@/hooks/use-is-client";
import { useSession } from "@/providers/session";
import { useWalletDrawer } from "@/providers/wallet-drawer";

function GateCard({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: ReactNode;
  action: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 rounded-[28px] border border-line bg-surface-1 px-8 py-12 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-accent-2 text-accent-1">{icon}</div>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="text-sm text-neutral-2">{description}</p>
      </div>
      {action}
    </div>
  );
}

/** Renders children only with a connected wallet (and, if asked, a SIWE session). */
export function WalletGate({
  children,
  requireSession = false,
  title = "Connect your wallet",
  description = "Your wallet is your identity in Consent Ledger. No account, no email.",
}: {
  children: ReactNode;
  requireSession?: boolean;
  title?: string;
  description?: ReactNode;
}) {
  const isClient = useIsClient();
  const { isConnected, status: connectionStatus } = useConnection();
  const { status, error, signIn } = useSession();
  const { open } = useWalletDrawer();

  if (!isClient || connectionStatus === "reconnecting" || connectionStatus === "connecting") {
    return <Skeleton className="mx-auto h-72 max-w-md rounded-[28px]" />;
  }

  if (!isConnected) {
    return (
      <GateCard
        icon={<Wallet className="size-6" />}
        title={title}
        description={description}
        action={
          <Button size="lg" onClick={() => open("connect")}>
            Connect wallet
          </Button>
        }
      />
    );
  }

  if (requireSession && status !== "authenticated") {
    return (
      <GateCard
        icon={<Lock className="size-6" />}
        title="Verify your wallet"
        description={
          <>
            Sign a short message to prove you own this address. It&apos;s free and doesn&apos;t send a
            transaction.
            {error && <span className="mt-3 block text-critical">{error}</span>}
          </>
        }
        action={
          <Button size="lg" loading={status === "signing"} onClick={() => signIn().catch(() => undefined)}>
            {status === "signing" ? "Check your wallet" : "Sign in"}
          </Button>
        }
      />
    );
  }

  return <>{children}</>;
}
