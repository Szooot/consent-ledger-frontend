"use client";

import { CheckCircle2, Download, ShieldOff, XCircle } from "lucide-react";
import Link from "next/link";
import { use, useMemo, useState } from "react";
import { isAddressEqual } from "viem";
import { useConnection } from "wagmi";
import { AccessDataModal } from "@/components/ledger/access-data-modal";
import { ActivityFeed } from "@/components/ledger/activity-feed";
import { ConsentStatusBadge } from "@/components/ledger/badges";
import { RevokeConsentModal } from "@/components/ledger/confirm-action-modals";
import { purposeLabel } from "@/components/ledger/consent-list";
import { AddressLink, TxLink } from "@/components/ledger/links";
import { PendingIndexing, usePendingIndexing } from "@/components/ledger/pending-indexing";
import { Button } from "@/components/ui/button";
import { Card, CopyButton, EmptyState, KeyValue, Skeleton } from "@/components/ui/primitives";
import { useConsent, useOnchainConsent, useUsages } from "@/hooks/use-ledger";
import { cn } from "@/lib/cn";
import { formatDateTime, shortHash } from "@/lib/format";
import { consentHistoryActivity, mergeActivity, usageActivity } from "@/lib/ledger-activity";
import { RelativeTime } from "@/components/ui/relative-time";
import { PageHeader } from "./page-header";

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-8 sm:px-6 sm:py-12">{children}</div>;
}

export function ConsentDetailView({ params }: { params: Promise<{ consentId: string }> }) {
  const { consentId } = use(params);

  if (!/^0x[0-9a-fA-F]{64}$/.test(consentId)) {
    return (
      <Shell>
        <EmptyState title="Invalid consent id" description="A consent id is a 32-byte hex value (0x…)." />
      </Shell>
    );
  }

  return <ConsentDetail consentId={consentId.toLowerCase()} />;
}

function ConsentDetail({ consentId }: { consentId: string }) {
  const { address } = useConnection();
  const consent = useConsent(consentId);
  const data = consent.data;
  const onchain = useOnchainConsent(
    data ? { datasetId: data.datasetId, grantee: data.grantee, purpose: data.purpose } : null,
  );
  const usages = useUsages({ consentId, limit: 50 });
  const activity = useMemo(
    () => mergeActivity([data ? consentHistoryActivity(data) : [], usages.data?.items.map(usageActivity) ?? []]),
    [data, usages.data],
  );
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const pending = usePendingIndexing({ account: address, consentId });

  if (consent.isLoading) {
    return (
      <Shell>
        <Skeleton className="h-24 w-full max-w-lg" />
        <Skeleton className="h-80 rounded-[20px]" />
      </Shell>
    );
  }

  if (!data) {
    if (pending.length > 0) {
      return (
        <Shell>
          <PageHeader title="Consent pending indexing" description={<span className="font-mono text-sm">{shortHash(consentId)}</span>} />
          <PendingIndexing account={address} consentId={consentId} />
        </Shell>
      );
    }
    return (
      <Shell>
        <EmptyState
          title="Consent not found"
          description="It may have been granted in the last ~15 minutes: the indexer only reads finalized blocks. Try again shortly."
        />
      </Shell>
    );
  }

  const live = onchain.data;
  const isOwner = Boolean(address && data.owner && isAddressEqual(address, data.owner));
  const isGrantee = Boolean(address && isAddressEqual(address, data.grantee));
  const validNow = live?.valid ?? data.status === "Valid";

  return (
    <Shell>
      <PendingIndexing account={address} consentId={consentId} />
      <PageHeader
        eyebrow={
          <Link href={`/datasets/${data.datasetId}`} className="hover:text-neutral-1">
            Dataset #{data.datasetId}
          </Link>
        }
        title={purposeLabel(data)}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <ConsentStatusBadge status={data.status} />
          </span>
        }
        action={
          <>
            {isGrantee && validNow && (
              <Button onClick={() => setAccessOpen(true)}>
                <Download className="size-4" /> Access data
              </Button>
            )}
            {isOwner && data.status === "Valid" && (
              <Button variant="danger" onClick={() => setRevokeOpen(true)}>
                <ShieldOff className="size-4" /> Revoke
              </Button>
            )}
          </>
        }
      />

      {/* Live verification, straight from ConsentManager.hasValidConsent */}
      <div
        className={cn(
          "flex flex-col gap-3 rounded-[20px] p-5 sm:flex-row sm:items-center",
          live ? (live.valid ? "bg-success-2" : "bg-critical-2") : "bg-surface-2",
        )}
      >
        {live ? (
          live.valid ? (
            <CheckCircle2 className="size-8 shrink-0 text-success" />
          ) : (
            <XCircle className="size-8 shrink-0 text-critical" />
          )
        ) : (
          <Skeleton className="size-8 rounded-full" />
        )}
        <div className="flex-1">
          <p className="font-semibold">
            {live ? (live.valid ? "Valid right now" : "Not valid right now") : "Checking on-chain…"}
          </p>
          <p className="text-sm text-neutral-2">
            Read live from <code className="text-xs">ConsentManager.hasValidConsent</code> — the same
            check the key service runs before releasing a key.
          </p>
        </div>
        {live && (
          <div className="text-sm sm:text-right">
            <p className="text-2xl font-semibold">{live.usageCount}</p>
            <p className="text-neutral-2">recorded {live.usageCount === 1 ? "use" : "uses"}</p>
          </div>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <section className="space-y-4">
            <h2 className="text-xl font-semibold">Data accesses</h2>
            {usages.isLoading ? (
              <Skeleton className="h-32" />
            ) : usages.data?.items.length ? (
              <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line">
                {usages.data.items.map((usage) => (
                  <li key={usage.evidenceHash} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                    <span className="font-medium">{formatDateTime(usage.timestamp)}</span>
                    <RelativeTime value={usage.timestamp} className="text-neutral-3" />
                    <span className="ml-auto inline-flex items-center gap-1 font-mono text-xs text-neutral-2">
                      evidence {shortHash(usage.evidenceHash)}
                      <CopyButton value={usage.evidenceHash} label="Copy evidence hash" />
                    </span>
                    <TxLink hash={usage.transactionHash} className="text-xs" />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl bg-surface-2 px-4 py-8 text-center text-sm text-neutral-3">
                The data hasn&apos;t been accessed under this consent.
              </p>
            )}
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">History</h2>
            <ActivityFeed items={activity} loading={usages.isLoading} showDataset={false} />
          </section>
        </div>

        <Card className="lg:sticky lg:top-24">
          <h2 className="pb-2 font-semibold">Consent record</h2>
          <div className="divide-y divide-line">
            {data.owner && (
              <KeyValue label="Data owner">
                <AddressLink address={data.owner} you={isOwner} />
              </KeyValue>
            )}
            <KeyValue label="Recipient">
              <AddressLink address={data.grantee} company={data.company} you={isGrantee} />
            </KeyValue>
            <KeyValue label="Dataset">
              <Link href={`/datasets/${data.datasetId}`} className="hover:text-accent-1">
                #{data.datasetId}
              </Link>
            </KeyValue>
            <KeyValue label="Purpose">
              {data.purposeText ?? (
                <span className="text-neutral-3" title={`Purpose text unknown. Hash: ${data.purpose}`}>
                  Unknown text ({shortHash(data.purpose)})
                </span>
              )}
            </KeyValue>
            <KeyValue label="Purpose hash">
              <span className="inline-flex items-center gap-1 font-mono">
                {shortHash(data.purpose)} <CopyButton value={data.purpose} />
              </span>
            </KeyValue>
            <KeyValue label="Granted">{formatDateTime(live?.grantedAt ?? data.grantedAt)}</KeyValue>
            <KeyValue label="Expires">
              {formatDateTime(live?.expiresAt && !Number.isNaN(live.expiresAt.getTime()) ? live.expiresAt : data.expiresAt)}
            </KeyValue>
            {(live?.revokedAt ?? data.revokedAt) && (
              <KeyValue label="Revoked">{formatDateTime(live?.revokedAt ?? data.revokedAt)}</KeyValue>
            )}
            {data.grantsCount > 1 && <KeyValue label="Granted">{data.grantsCount} times (renewed)</KeyValue>}
            <KeyValue label="Consent id">
              <span className="inline-flex items-center gap-1 font-mono">
                {shortHash(data.consentId)} <CopyButton value={data.consentId} />
              </span>
            </KeyValue>
          </div>
        </Card>
      </div>

      {isOwner && (
        <RevokeConsentModal
          open={revokeOpen}
          onClose={() => setRevokeOpen(false)}
          consent={{
            datasetId: data.datasetId,
            grantee: data.grantee,
            purpose: data.purpose,
            purposeText: purposeLabel(data),
            granteeName: data.company?.name,
          }}
        />
      )}
      {isGrantee && (
        <AccessDataModal
          open={accessOpen}
          onClose={() => setAccessOpen(false)}
          consent={{ datasetId: data.datasetId, purpose: data.purpose, purposeText: data.purposeText }}
        />
      )}
    </Shell>
  );
}
