"use client";

import { Database, Plus, ShieldOff } from "lucide-react";
import { useMemo, useState } from "react";
import { useConnection } from "wagmi";
import { ActivityFeed } from "@/components/ledger/activity-feed";
import { RevokeConsentModal } from "@/components/ledger/confirm-action-modals";
import { ConsentList, purposeLabel } from "@/components/ledger/consent-list";
import { countByDataset, DatasetCard, NO_COUNTS, PendingDatasetCard } from "@/components/ledger/dataset-card";
import { DatasetFileModal } from "@/components/ledger/dataset-file-modal";
import { WalletGate } from "@/components/ledger/gates";
import { IndexerNotice } from "@/components/ledger/indexer-notice";
import { PendingIndexing } from "@/components/ledger/pending-indexing";
import { Button } from "@/components/ui/button";
import { EmptyState, SegmentedControl, Skeleton, Stat } from "@/components/ui/primitives";
import { useActivity, useConsents, useDatasets, useUsages } from "@/hooks/use-ledger";
import { useLocalActivity } from "@/lib/activity";
import { type Consent, type ConsentStatus } from "@/lib/api";
import { type Category } from "@/lib/categories";
import { formatCount } from "@/lib/format";
import { PageHeader } from "./page-header";

type Tab = "datasets" | "consents" | "activity";

export function DatasetsView() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12">
      <WalletGate
        title="Your data, your rules"
        description="Connect the wallet you use as a data owner to register datasets and decide who may train on them."
      >
        <OwnerDashboard />
      </WalletGate>
    </div>
  );
}

function OwnerDashboard() {
  const { address } = useConnection();
  const [tab, setTab] = useState<Tab>("datasets");
  const [registerOpen, setRegisterOpen] = useState(false);
  const [status, setStatus] = useState<ConsentStatus | "all">("all");
  const [revoking, setRevoking] = useState<Consent | null>(null);

  const datasets = useDatasets({ owner: address, limit: 100 });
  const consents = useConsents({ owner: address, status: status === "all" ? undefined : status, limit: 100 });
  const allConsents = useConsents({ owner: address, limit: 100 });
  const usages = useUsages({ owner: address, limit: 100 });
  const activity = useActivity({ address, limit: 30 });
  const local = useLocalActivity(address);

  const items = datasets.data?.items;

  // Datasets registered from this browser that the indexer hasn't caught up with.
  const pending = useMemo(() => {
    const indexed = new Set(items?.map((d) => d.datasetId));
    const deleted = new Set(local.filter((e) => e.kind === "delete").map((e) => e.datasetId));
    return local.filter(
      (entry) =>
        entry.kind === "register" &&
        entry.datasetId &&
        !indexed.has(entry.datasetId) &&
        !deleted.has(entry.datasetId),
    );
  }, [items, local]);

  const counts = useMemo(
    () => (allConsents.data && usages.data ? countByDataset(allConsents.data.items, usages.data.items) : undefined),
    [allConsents.data, usages.data],
  );

  const totals = useMemo(
    () => ({
      active: items?.filter((d) => d.active).length ?? 0,
      consents: allConsents.data?.items.filter((c) => c.status === "Valid").length ?? 0,
      uses: usages.data?.total ?? 0,
    }),
    [items, allConsents.data, usages.data],
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Your data"
        description="Register encrypted datasets, decide who may use them and see every access."
        action={
          <Button onClick={() => setRegisterOpen(true)}>
            <Plus className="size-4" /> Register dataset
          </Button>
        }
      />

      <PendingIndexing account={address} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Active datasets" value={formatCount(totals.active)} loading={datasets.isLoading} />
        <Stat label="Active consents" value={formatCount(totals.consents)} loading={allConsents.isLoading} />
        <Stat label="Recorded uses" value={formatCount(totals.uses)} loading={usages.isLoading} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "datasets", label: "Datasets", count: datasets.data?.total },
            { value: "consents", label: "Consents given" },
            { value: "activity", label: "Activity" },
          ]}
        />
        <IndexerNotice />
      </div>

      {tab === "datasets" &&
        (datasets.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-56 rounded-[20px]" />
            ))}
          </div>
        ) : !items?.length && pending.length === 0 ? (
          <EmptyState
            icon={<Database className="size-6" />}
            title="No datasets yet"
            description="Register a file: it's encrypted in your browser, only its fingerprint goes on-chain, and nobody can read it without your consent."
            action={
              <Button onClick={() => setRegisterOpen(true)}>
                <Plus className="size-4" /> Register your first dataset
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pending.map((entry) => (
              <PendingDatasetCard
                key={entry.id}
                datasetId={entry.datasetId!}
                category={entry.description as Category | undefined}
              />
            ))}
            {items?.map((dataset) => (
              <DatasetCard
                key={dataset.datasetId}
                dataset={dataset}
                counts={counts && (counts.get(dataset.datasetId) ?? NO_COUNTS)}
                showKeyWarning
              />
            ))}
          </div>
        ))}

      {tab === "consents" && (
        <div className="space-y-4">
          <SegmentedControl
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "All" },
              { value: "Valid", label: "Active" },
              { value: "Expired", label: "Expired" },
              { value: "Revoked", label: "Revoked" },
            ]}
          />
          <ConsentList
            perspective="owner"
            consents={consents.data?.items}
            loading={consents.isLoading}
            actions={(consent) =>
              consent.status === "Valid" && (
                <Button size="sm" variant="danger" onClick={() => setRevoking(consent)}>
                  <ShieldOff className="size-3.5" /> Revoke
                </Button>
              )
            }
            empty={
              <EmptyState
                title="No consents here"
                description="Open a dataset and grant a consent to a company for a specific purpose."
              />
            }
          />
        </div>
      )}

      {tab === "activity" && (
        <ActivityFeed items={activity.data} loading={activity.isLoading} emptyLabel="Nothing happened with your data yet" />
      )}

      <DatasetFileModal mode={{ kind: "register" }} open={registerOpen} onClose={() => setRegisterOpen(false)} />

      {revoking && (
        <RevokeConsentModal
          open
          onClose={() => setRevoking(null)}
          consent={{
            datasetId: revoking.datasetId,
            grantee: revoking.grantee,
            purpose: revoking.purpose,
            purposeText: purposeLabel(revoking),
            granteeName: revoking.company?.name,
          }}
        />
      )}
    </div>
  );
}
