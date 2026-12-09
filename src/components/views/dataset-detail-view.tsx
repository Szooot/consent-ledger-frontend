"use client";

import { ArrowUpRight, Info, KeyRound, RefreshCw, ShieldCheck, ShieldOff, Trash2 } from "lucide-react";
import Link from "next/link";
import { use, useMemo, useState } from "react";
import { isAddressEqual } from "viem";
import { useConnection } from "wagmi";
import { ActivityFeed } from "@/components/ledger/activity-feed";
import { CategoryBadge, DatasetStatusBadge } from "@/components/ledger/badges";
import { DeleteDatasetModal, RevokeConsentModal } from "@/components/ledger/confirm-action-modals";
import { ConsentList, purposeLabel } from "@/components/ledger/consent-list";
import { DatasetFileModal } from "@/components/ledger/dataset-file-modal";
import { GrantConsentModal } from "@/components/ledger/grant-consent-modal";
import { PendingIndexing } from "@/components/ledger/pending-indexing";
import { AddressLink, TxLink } from "@/components/ledger/links";
import { Button } from "@/components/ui/button";
import { Badge, Card, CopyButton, EmptyState, KeyValue, SegmentedControl, Skeleton } from "@/components/ui/primitives";
import { useConsents, useDataset, useOnchainDataset, useUsages } from "@/hooks/use-ledger";
import { type Consent, type ConsentStatus } from "@/lib/api";
import { CATEGORY_META } from "@/lib/categories";
import { formatDate, formatDateTime, shortHash } from "@/lib/format";
import { digestToCids, gatewayUrl } from "@/lib/ipfs";
import { consentActivity, datasetHistoryActivity, mergeActivity, usageActivity } from "@/lib/ledger-activity";
import { PageHeader } from "./page-header";

export function DatasetDetailView({ params }: { params: Promise<{ datasetId: string }> }) {
  const { datasetId: raw } = use(params);
  const valid = /^\d{1,78}$/.test(raw);

  if (!valid) {
    return (
      <Shell>
        <EmptyState title="Invalid dataset id" description="Dataset ids are whole numbers, e.g. 12." />
      </Shell>
    );
  }

  return <DatasetDetail datasetId={BigInt(raw).toString()} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-8 sm:px-6 sm:py-12">{children}</div>;
}

function DatasetDetail({ datasetId }: { datasetId: string }) {
  const { address } = useConnection();
  const indexed = useDataset(datasetId);
  const onchain = useOnchainDataset(datasetId);
  const [status, setStatus] = useState<ConsentStatus | "all">("all");
  const consents = useConsents({ datasetId, status: status === "all" ? undefined : status, limit: 100 });
  const allConsents = useConsents({ datasetId, limit: 100 });
  const usages = useUsages({ datasetId, limit: 50 });

  const [grantOpen, setGrantOpen] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [revoking, setRevoking] = useState<Consent | null>(null);

  const loading = onchain.isLoading && indexed.isLoading;
  const chain = onchain.data;
  const db = indexed.data;

  // Exact dataset events plus the latest grant/revocation of each consent and every use.
  const activity = useMemo(
    () =>
      mergeActivity(
        [
          db ? datasetHistoryActivity(db) : [],
          allConsents.data?.items.flatMap(consentActivity) ?? [],
          usages.data?.items.map(usageActivity) ?? [],
        ],
        30,
      ),
    [db, allConsents.data, usages.data],
  );
  const activityLoading = indexed.isLoading || allConsents.isLoading || usages.isLoading;
  const activeConsents = allConsents.data?.items.filter((c) => c.status === "Valid").length ?? 0;

  if (loading) {
    return (
      <Shell>
        <Skeleton className="h-24 w-full max-w-lg" />
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <Skeleton className="h-96 rounded-[20px]" />
          <Skeleton className="h-96 rounded-[20px]" />
        </div>
      </Shell>
    );
  }

  if (chain === null && !db) {
    return (
      <Shell>
        <EmptyState
          title={`Dataset #${datasetId} doesn't exist`}
          description="It isn't registered on-chain. Check the id or browse the explorer."
          action={<Link href="/explore" className="text-sm font-medium text-accent-1">Go to Explore</Link>}
        />
      </Shell>
    );
  }

  // On-chain state wins: it is current, the indexer only follows finalized blocks.
  const owner = chain?.owner ?? db?.owner;
  const category = chain?.category ?? db?.category ?? "Other";
  const active = chain?.active ?? db?.active ?? false;
  const cidDigest = chain?.cidDigest ?? db?.cidDigest;
  const isOwner = Boolean(address && owner && isAddressEqual(address, owner));

  return (
    <Shell>
      <PageHeader
        eyebrow={
          <Link href="/explore" className="hover:text-neutral-1">
            Explore
          </Link>
        }
        title={
          <span className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-surface-2 text-2xl">
              {CATEGORY_META[category].emoji}
            </span>
            Dataset #{datasetId}
          </span>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={category} />
            <DatasetStatusBadge active={active} />
            {owner && (
              <span className="inline-flex items-center gap-1.5 text-sm">
                owned by <AddressLink address={owner} you={isOwner} />
              </span>
            )}
          </span>
        }
        action={
          isOwner &&
          active && (
            <>
              <Button onClick={() => setGrantOpen(true)}>
                <ShieldCheck className="size-4" /> Grant consent
              </Button>
              <Button variant="secondary" onClick={() => setReplaceOpen(true)}>
                <RefreshCw className="size-4" /> Replace file
              </Button>
              <Button variant="danger" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="size-4" />
                <span className="sr-only sm:not-sr-only">Delete</span>
              </Button>
            </>
          )
        }
      />

      {!db && chain && (
        <p className="flex items-start gap-2 rounded-2xl bg-accent-2 px-4 py-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-accent-1" />
          This dataset is on-chain but not indexed yet (the indexer waits for finalized blocks,
          ~15 minutes). Consents and history will show up then.
        </p>
      )}

      <PendingIndexing account={address} datasetId={datasetId} />

      {isOwner && active && db && !db.hasKey && (
        <p className="flex items-start gap-2 rounded-2xl bg-warning-2 px-4 py-3 text-sm text-warning">
          <KeyRound className="mt-0.5 size-4 shrink-0" />
          The key service has no key for this dataset, so companies with a consent can&apos;t open
          it. Use &ldquo;Replace file&rdquo; to encrypt it again and hand over a new key.
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Consents</h2>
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
            </div>
            <ConsentList
              perspective="owner"
              consents={consents.data?.items}
              loading={consents.isLoading}
              actions={(consent) =>
                isOwner &&
                consent.status === "Valid" && (
                  <Button size="sm" variant="danger" onClick={() => setRevoking(consent)}>
                    <ShieldOff className="size-3.5" /> Revoke
                  </Button>
                )
              }
              empty={
                <EmptyState
                  title="No consents"
                  description={
                    isOwner
                      ? "Nobody may use this dataset yet. Grant a consent to a company for a specific purpose."
                      : "Nobody may use this dataset at the moment."
                  }
                  action={
                    isOwner && active ? (
                      <Button size="sm" onClick={() => setGrantOpen(true)}>
                        Grant consent
                      </Button>
                    ) : undefined
                  }
                />
              }
            />
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">History</h2>
            <ActivityFeed items={activity} loading={activityLoading} showDataset={false} />
          </section>
        </div>

        <Card className="space-y-1 lg:sticky lg:top-24">
          <div className="flex items-center justify-between pb-2">
            <h2 className="font-semibold">Details</h2>
            {chain && (
              <Badge tone="success">
                <ShieldCheck className="size-3" /> Live on-chain
              </Badge>
            )}
          </div>
          <div className="divide-y divide-line">
            {owner && (
              <KeyValue label="Owner">
                <AddressLink address={owner} you={isOwner} />
              </KeyValue>
            )}
            <KeyValue label="Registered">{formatDateTime(chain?.createdAt ?? db?.createdAt)}</KeyValue>
            {db?.updatedAt && db.updatedAt !== db.createdAt && (
              <KeyValue label="File replaced">{formatDate(db.updatedAt)}</KeyValue>
            )}
            {db?.deletedAt && <KeyValue label="Deleted">{formatDateTime(db.deletedAt)}</KeyValue>}
            {cidDigest && (
              <KeyValue label="Fingerprint">
                <span className="inline-flex items-center gap-1 font-mono">
                  {shortHash(cidDigest)} <CopyButton value={cidDigest} label="Copy SHA-256 digest" />
                </span>
              </KeyValue>
            )}
            {cidDigest && (
              <KeyValue label="Encrypted file">
                <a
                  href={gatewayUrl(digestToCids(cidDigest)[0])}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 hover:text-accent-1"
                >
                  IPFS <ArrowUpRight className="size-3" />
                </a>
              </KeyValue>
            )}
            {db && (
              <>
                <KeyValue label="Consents">
                  {activeConsents} active / {allConsents.data?.total ?? 0} total
                </KeyValue>
                <KeyValue label="Recorded uses">{usages.data?.total ?? 0}</KeyValue>
                {isOwner && (
                  <KeyValue label="Key in key service">
                    {db.hasKey ? <Badge tone="success">Stored</Badge> : <Badge tone="warning">Missing</Badge>}
                  </KeyValue>
                )}
                <KeyValue label="Registration tx">
                  <TxLink hash={db.createdTransaction} />
                </KeyValue>
              </>
            )}
          </div>
        </Card>
      </div>

      {isOwner && (
        <>
          <GrantConsentModal datasetId={datasetId} open={grantOpen} onClose={() => setGrantOpen(false)} />
          <DatasetFileModal
            mode={{ kind: "replace", datasetId }}
            open={replaceOpen}
            onClose={() => setReplaceOpen(false)}
          />
          <DeleteDatasetModal datasetId={datasetId} open={deleteOpen} onClose={() => setDeleteOpen(false)} />
          {revoking && (
            <RevokeConsentModal
              open
              onClose={() => setRevoking(null)}
              consent={{
                datasetId,
                grantee: revoking.grantee,
                purpose: revoking.purpose,
                purposeText: purposeLabel(revoking),
                granteeName: revoking.company?.name,
              }}
            />
          )}
        </>
      )}
    </Shell>
  );
}
