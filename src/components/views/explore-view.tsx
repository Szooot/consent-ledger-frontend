"use client";

import { BadgeCheck, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ActivityFeed } from "@/components/ledger/activity-feed";
import { DatasetCard } from "@/components/ledger/dataset-card";
import { AddressLink } from "@/components/ledger/links";
import { resolveSearch } from "@/components/layout/search-bar";
import { Button } from "@/components/ui/button";
import { Card, Skeleton, Stat } from "@/components/ui/primitives";
import { useActivity, useCompanies, useDatasets, useIndexerStatus, useStats } from "@/hooks/use-ledger";
import { formatCount } from "@/lib/format";
import { RelativeTime } from "@/components/ui/relative-time";
import { PageHeader } from "./page-header";

export function ExploreView() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [invalid, setInvalid] = useState(false);
  const stats = useStats();
  const indexer = useIndexerStatus();
  const activity = useActivity({ limit: 25 });
  const datasets = useDatasets({ limit: 6, active: true });
  const companies = useCompanies();

  return (
    <div className="mx-auto max-w-[1200px] space-y-10 px-4 py-8 sm:px-6 sm:py-12">
      <PageHeader
        title="Explore the ledger"
        description="Every dataset, consent and data access is public and verifiable. Look anything up — no wallet needed."
      />

      <form
        className="relative max-w-2xl"
        onSubmit={(event) => {
          event.preventDefault();
          const target = resolveSearch(query);
          if (target) router.push(target);
          else setInvalid(true);
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-neutral-3" />
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setInvalid(false);
          }}
          placeholder="Dataset id, wallet address or consent id"
          className="h-14 w-full rounded-[20px] border border-line bg-surface-2 pr-32 pl-13 text-base outline-none placeholder:text-neutral-3 focus:border-line-strong focus:bg-surface-1"
        />
        <Button type="submit" className="absolute top-1/2 right-2 -translate-y-1/2">
          Search
        </Button>
        {invalid && (
          <p className="mt-2 text-sm text-critical">
            Enter a dataset id (e.g. 12), an address (0x… 40 hex) or a consent id (0x… 64 hex).
          </p>
        )}
      </form>

      {stats.isError ? (
        <p className="rounded-2xl bg-critical-2 px-4 py-3 text-sm text-critical">
          The Consent Ledger API is unreachable, so ledger statistics and lists can&apos;t load.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Datasets" value={formatCount(stats.data?.activeDatasets ?? 0)} loading={stats.isLoading} />
          <Stat label="Active consents" value={formatCount(stats.data?.activeConsents ?? 0)} loading={stats.isLoading} />
          <Stat label="Recorded uses" value={formatCount(stats.data?.usages ?? 0)} loading={stats.isLoading} />
          <Stat label="Verified companies" value={formatCount(stats.data?.companies ?? 0)} loading={stats.isLoading} />
        </div>
      )}

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <section className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-semibold">Recent activity</h2>
            {indexer.data && (
              <span className="text-xs text-neutral-3">synced <RelativeTime value={indexer.data.indexedAt} /></span>
            )}
          </div>
          <ActivityFeed items={activity.data} loading={activity.isLoading} emptyLabel="The ledger is empty so far" />
        </section>

        <aside className="space-y-8">
          <section className="space-y-4">
            <h2 className="text-xl font-semibold">Verified companies</h2>
            <Card className="p-2">
              {companies.isLoading ? (
                <Skeleton className="h-24" />
              ) : companies.data?.length ? (
                <ul>
                  {companies.data.slice(0, 8).map((company) => (
                    <li key={company.address} className="rounded-2xl px-3 py-2.5 hover:bg-surface-2">
                      <AddressLink
                        address={company.address}
                        company={{ name: company.name, verified: company.verified }}
                      />
                      {company.domain && <p className="pl-7 text-xs text-neutral-3">{company.domain}</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 px-3 py-6 text-sm text-neutral-3">
                  <BadgeCheck className="size-4" /> No verified companies yet
                </p>
              )}
            </Card>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">Latest datasets</h2>
            {datasets.isLoading ? (
              <Skeleton className="h-56 rounded-[20px]" />
            ) : datasets.data?.items.length ? (
              <div className="space-y-3">
                {datasets.data.items.map((dataset) => (
                  <DatasetCard key={dataset.datasetId} dataset={dataset} />
                ))}
              </div>
            ) : (
              <p className="rounded-2xl bg-surface-2 px-4 py-6 text-center text-sm text-neutral-3">No datasets yet</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
