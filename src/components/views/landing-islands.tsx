"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useConnection } from "wagmi";
import { Button, ButtonLink } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/primitives";
import { useStats } from "@/hooks/use-ledger";
import { formatCount } from "@/lib/format";
import { useWalletDrawer } from "@/providers/wallet-drawer";

export function HeroActions() {
  const router = useRouter();
  const { isConnected } = useConnection();
  const { open } = useWalletDrawer();

  return (
    <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
      <Button
        className="h-14 rounded-[20px] px-8 text-lg"
        onClick={() => (isConnected ? router.push("/datasets") : open("connect"))}
      >
        Get started <ArrowRight className="size-5" />
      </Button>
      <ButtonLink href="/explore" variant="secondary" className="h-14 rounded-[20px] px-8 text-lg">
        Explore the ledger
      </ButtonLink>
    </div>
  );
}

export function LiveStats() {
  const stats = useStats();
  if (stats.isError) return null;

  const items = [
    { label: "datasets protected", value: stats.data?.activeDatasets },
    { label: "active consents", value: stats.data?.activeConsents },
    { label: "uses on record", value: stats.data?.usages },
    { label: "verified companies", value: stats.data?.companies },
  ];

  return (
    <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="text-center">
          {stats.isLoading ? (
            <Skeleton className="mx-auto h-9 w-16" />
          ) : (
            <p className="text-3xl font-semibold tracking-tight">{formatCount(item.value ?? 0)}</p>
          )}
          <p className="mt-1 text-sm text-neutral-2">{item.label}</p>
        </div>
      ))}
    </div>
  );
}
