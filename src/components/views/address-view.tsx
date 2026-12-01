"use client";

import { ArrowUpRight, BadgeCheck, Database } from "lucide-react";
import { use, useMemo, useState } from "react";
import { type Address, getAddress, isAddress, isAddressEqual } from "viem";
import { useConnection } from "wagmi";
import { ActivityFeed } from "@/components/ledger/activity-feed";
import { ConsentList } from "@/components/ledger/consent-list";
import { countByDataset, DatasetCard, NO_COUNTS } from "@/components/ledger/dataset-card";
import { AddressAvatar } from "@/components/wallet/address-avatar";
import { Badge, CopyButton, EmptyState, SegmentedControl, Skeleton } from "@/components/ui/primitives";
import { explorerUrl } from "@/config/env";
import { useActivity, useCompany, useConsents, useDatasets, useUsages } from "@/hooks/use-ledger";
import { shortAddress } from "@/lib/format";

type Tab = "datasets" | "received" | "given" | "activity";

export function AddressView({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params);

  if (!isAddress(address)) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6">
        <EmptyState title="Invalid address" description="Expected a 0x-prefixed, 40-character hex address." />
      </div>
    );
  }

  return <AddressProfile address={getAddress(address)} />;
}

function AddressProfile({ address }: { address: Address }) {
  const { address: me } = useConnection();
  const company = useCompany(address);
  const datasets = useDatasets({ owner: address, limit: 100 });
  const received = useConsents({ grantee: address, limit: 100 });
  const given = useConsents({ owner: address, limit: 100 });
  const ownerUsages = useUsages({ owner: address, limit: 100 });
  const activity = useActivity({ address, limit: 40 });
  const counts = useMemo(
    () => (given.data && ownerUsages.data ? countByDataset(given.data.items, ownerUsages.data.items) : undefined),
    [given.data, ownerUsages.data],
  );

  const isMe = Boolean(me && isAddressEqual(me, address));
  const defaultTab: Tab = company.data ? "received" : "datasets";
  const [tab, setTab] = useState<Tab | null>(null);
  const currentTab = tab ?? defaultTab;
  const externalUrl = explorerUrl(`/address/${address}`);

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <AddressAvatar address={address} size={72} />
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">
              {company.data?.name ?? shortAddress(address, 6)}
            </h1>
            {company.data?.verified && (
              <Badge tone="accent">
                <BadgeCheck className="size-3.5" /> Verified company
              </Badge>
            )}
            {company.data && !company.data.verified && <Badge tone="warning">Unverified company</Badge>}
            {isMe && <Badge>You</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-2">
            <span className="font-mono break-all">{address}</span>
            <CopyButton value={address} label="Copy address" />
            {externalUrl && (
              <a href={externalUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:text-neutral-1">
                Etherscan <ArrowUpRight className="size-3" />
              </a>
            )}
          </div>
          {company.data?.description && <p className="max-w-2xl text-sm text-neutral-2">{company.data.description}</p>}
          {company.data?.domain && <p className="text-sm text-neutral-3">{company.data.domain}</p>}
        </div>
      </div>

      <SegmentedControl
        value={currentTab}
        onChange={setTab}
        options={[
          { value: "datasets", label: "Datasets", count: datasets.data?.total },
          { value: "received", label: "Consents received", count: received.data?.total },
          { value: "given", label: "Consents given", count: given.data?.total },
          { value: "activity", label: "Activity" },
        ]}
      />

      {currentTab === "datasets" &&
        (datasets.isLoading ? (
          <Skeleton className="h-56 rounded-[20px]" />
        ) : datasets.data?.items.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {datasets.data.items.map((dataset) => (
              <DatasetCard
                key={dataset.datasetId}
                dataset={dataset}
                counts={counts && (counts.get(dataset.datasetId) ?? NO_COUNTS)}
              />
            ))}
          </div>
        ) : (
          <EmptyState icon={<Database className="size-6" />} title="No datasets" description="This address hasn't registered any datasets." />
        ))}

      {currentTab === "received" && (
        <ConsentList
          perspective="grantee"
          consents={received.data?.items}
          loading={received.isLoading}
          empty={<EmptyState title="No consents received" />}
        />
      )}

      {currentTab === "given" && (
        <ConsentList
          perspective="owner"
          consents={given.data?.items}
          loading={given.isLoading}
          empty={<EmptyState title="No consents given" />}
        />
      )}

      {currentTab === "activity" && <ActivityFeed items={activity.data} loading={activity.isLoading} />}
    </div>
  );
}
