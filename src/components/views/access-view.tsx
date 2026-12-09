"use client";

import { ArrowRight, BadgeCheck, Building2, Download, KeyRound } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useConnection } from "wagmi";
import { AccessDataModal } from "@/components/ledger/access-data-modal";
import { ConsentList } from "@/components/ledger/consent-list";
import { WalletGate } from "@/components/ledger/gates";
import { IndexerNotice } from "@/components/ledger/indexer-notice";
import { PendingIndexing } from "@/components/ledger/pending-indexing";
import { TxLink } from "@/components/ledger/links";
import { Button } from "@/components/ui/button";
import { EmptyState, SegmentedControl, Skeleton, Stat } from "@/components/ui/primitives";
import { useCompany, useConsents, useUsages } from "@/hooks/use-ledger";
import { type Consent, type ConsentStatus } from "@/lib/api";
import { formatCount, formatDateTime, shortHash } from "@/lib/format";
import { PageHeader } from "./page-header";

export function AccessView() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12">
      <WalletGate
        title="Access for AI companies"
        description="Connect your company wallet to see the datasets people allowed you to use and request their keys."
      >
        <GranteeDashboard />
      </WalletGate>
    </div>
  );
}

function GranteeDashboard() {
  const { address } = useConnection();
  const [tab, setTab] = useState<"consents" | "usage">("consents");
  const [status, setStatus] = useState<ConsentStatus | "all">("Valid");
  const [accessing, setAccessing] = useState<Consent | null>(null);

  const company = useCompany(address);
  const all = useConsents({ grantee: address, limit: 100 });
  const consents = useConsents({ grantee: address, status: status === "all" ? undefined : status, limit: 100 });
  const usages = useUsages({ grantee: address, limit: 100 });

  const totals = useMemo(
    () => ({
      active: all.data?.items.filter((c) => c.status === "Valid").length ?? 0,
      datasets: new Set(all.data?.items.map((c) => c.datasetId)).size,
    }),
    [all.data],
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Access"
        description="Datasets their owners allowed you to use, for which purpose and until when. Every key release is logged on-chain."
      />

      <CompanyBanner company={company.data} loading={company.isLoading} />

      <PendingIndexing account={address} kinds={["access"]} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Active consents" value={formatCount(totals.active)} loading={all.isLoading} />
        <Stat label="Datasets" value={formatCount(totals.datasets)} loading={all.isLoading} />
        <Stat label="Your recorded uses" value={formatCount(usages.data?.total ?? 0)} loading={usages.isLoading} />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "consents", label: "Consents received" },
            { value: "usage", label: "Usage log" },
          ]}
        />
        <IndexerNotice />
      </div>

      {tab === "consents" && (
        <div className="space-y-4">
          <SegmentedControl
            value={status}
            onChange={setStatus}
            options={[
              { value: "Valid", label: "Active" },
              { value: "all", label: "All" },
              { value: "Expired", label: "Expired" },
              { value: "Revoked", label: "Revoked" },
            ]}
          />
          <ConsentList
            perspective="grantee"
            consents={consents.data?.items}
            loading={consents.isLoading}
            actions={(consent) =>
              consent.status === "Valid" && (
                <Button size="sm" onClick={() => setAccessing(consent)}>
                  <Download className="size-3.5" /> Access data
                </Button>
              )
            }
            empty={
              <EmptyState
                icon={<KeyRound className="size-6" />}
                title="No consents yet"
                description="Data owners grant consents to your address. A verified company profile makes it easy for them to find you."
                action={
                  <Link href="/company" className="text-sm font-medium text-accent-1">
                    Set up company profile
                  </Link>
                }
              />
            }
          />
        </div>
      )}

      {tab === "usage" &&
        (usages.isLoading ? (
          <Skeleton className="h-40" />
        ) : usages.data?.items.length ? (
          <div className="overflow-x-auto rounded-[20px] border border-line">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-surface-2 text-left text-xs text-neutral-2">
                <tr>
                  <th className="px-4 py-3 font-medium">When</th>
                  <th className="px-4 py-3 font-medium">Dataset</th>
                  <th className="px-4 py-3 font-medium">Purpose</th>
                  <th className="px-4 py-3 font-medium">Evidence</th>
                  <th className="px-4 py-3 font-medium">Transaction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {usages.data.items.map((usage) => (
                  <tr key={usage.evidenceHash}>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDateTime(usage.timestamp)}</td>
                    <td className="px-4 py-3">
                      <Link href={`/datasets/${usage.datasetId}`} className="hover:text-accent-1">
                        #{usage.datasetId}
                      </Link>
                    </td>
                    <td className="max-w-[240px] truncate px-4 py-3">
                      <Link
                        href={`/consents/${usage.consentId}`}
                        className="hover:text-accent-1"
                        title={usage.purposeText ? `${usage.purposeText}\n${usage.purpose}` : usage.purpose}
                      >
                        {usage.purposeText ?? shortHash(usage.purpose)}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{shortHash(usage.evidenceHash)}</td>
                    <td className="px-4 py-3 text-xs">
                      <TxLink hash={usage.transactionHash} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No recorded uses" description="Each key you request is logged here and in the on-chain UsageLog." />
        ))}

      {accessing && (
        <AccessDataModal
          open
          onClose={() => setAccessing(null)}
          consent={{ datasetId: accessing.datasetId, purpose: accessing.purpose, purposeText: accessing.purposeText }}
        />
      )}
    </div>
  );
}

function CompanyBanner({
  company,
  loading,
}: {
  company: { name: string; verified: boolean } | null | undefined;
  loading: boolean;
}) {
  if (loading) return <Skeleton className="h-20 rounded-[20px]" />;

  if (company?.verified) {
    return (
      <Link
        href="/company"
        className="flex items-center gap-3 rounded-[20px] border border-line px-5 py-4 transition-colors hover:bg-surface-2"
      >
        <BadgeCheck className="size-6 text-accent-1" />
        <div className="flex-1">
          <p className="font-semibold">{company.name}</p>
          <p className="text-sm text-neutral-2">Verified company · listed for data owners</p>
        </div>
        <ArrowRight className="size-4 text-neutral-3" />
      </Link>
    );
  }

  return (
    <Link
      href="/company"
      className="flex items-center gap-4 rounded-[20px] bg-accent-2 px-5 py-4 transition-colors hover:bg-accent-2-hover"
    >
      <span className="flex size-11 items-center justify-center rounded-2xl bg-surface-1 text-accent-1">
        <Building2 className="size-5" />
      </span>
      <div className="flex-1">
        <p className="font-semibold">
          {company ? `${company.name} isn't verified yet` : "Create your company profile"}
        </p>
        <p className="text-sm text-neutral-2">
          Owners only see verified companies when granting consent. Verify with a DNS record.
        </p>
      </div>
      <ArrowRight className="size-4 text-accent-1" />
    </Link>
  );
}
