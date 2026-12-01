import { type Address, type Hex } from "viem";
import {
  type CompanySummary,
  type Consent,
  type ConsentDetails,
  type Dataset,
  type DatasetDetails,
  type Usage,
} from "./api";
import { type Category } from "./categories";

/**
 * The backend has no activity endpoint, so feeds are assembled here from what it
 * serves: exact on-chain events where it has them (dataset and consent `history`,
 * usages) and, for lists, events derived from the records' timestamps. Derived
 * consent events have no transaction hash, and a re-granted consent only shows
 * its latest grant.
 */
export type ActivityType = "Registered" | "Updated" | "Deleted" | "Granted" | "Revoked" | "Used";

export interface ActivityItem {
  id: string;
  type: ActivityType;
  timestamp: string;
  blockNumber: string | null;
  transactionHash: Hex | null;
  datasetId: string;
  owner?: Address | null;
  category?: Category;
  grantee?: Address;
  company?: CompanySummary | null;
  purposeText?: string | null;
  expiresAt?: string | null;
}

/** Exact Registered / Updated / Deleted events of one dataset. */
export function datasetHistoryActivity(dataset: DatasetDetails): ActivityItem[] {
  return dataset.history.map((event) => ({
    id: `dataset-${dataset.datasetId}-${event.transactionHash}-${event.type}`,
    type: event.type,
    timestamp: event.timestamp,
    blockNumber: event.blockNumber,
    transactionHash: event.transactionHash,
    datasetId: dataset.datasetId,
    owner: dataset.owner,
    category: dataset.category,
  }));
}

/** Exact Granted / Revoked events of one consent. */
export function consentHistoryActivity(consent: ConsentDetails): ActivityItem[] {
  return consent.history.map((event) => ({
    id: `consent-${consent.consentId}-${event.transactionHash}-${event.type}`,
    type: event.type,
    timestamp: event.timestamp,
    blockNumber: event.blockNumber,
    transactionHash: event.transactionHash,
    datasetId: consent.datasetId,
    grantee: consent.grantee,
    company: consent.company,
    purposeText: consent.purposeText,
    expiresAt: event.expiresAt,
  }));
}

/** Registration, last file replacement and deletion, from a dataset list item. */
export function datasetActivity(dataset: Dataset): ActivityItem[] {
  const base = { datasetId: dataset.datasetId, owner: dataset.owner, category: dataset.category, blockNumber: null };
  const items: ActivityItem[] = [
    {
      ...base,
      id: `dataset-${dataset.datasetId}-${dataset.createdTransaction}-Registered`,
      type: "Registered",
      timestamp: dataset.createdAt,
      transactionHash: dataset.createdTransaction,
    },
  ];
  if (dataset.updatedAt !== dataset.createdAt && dataset.updatedAt !== dataset.deletedAt) {
    items.push({
      ...base,
      id: `dataset-${dataset.datasetId}-${dataset.updatedAt}-Updated`,
      type: "Updated",
      timestamp: dataset.updatedAt,
      transactionHash: null,
    });
  }
  if (dataset.deletedAt) {
    items.push({
      ...base,
      id: `dataset-${dataset.datasetId}-${dataset.deletedAt}-Deleted`,
      type: "Deleted",
      timestamp: dataset.deletedAt,
      transactionHash: null,
    });
  }
  return items;
}

/** Latest grant and the revocation, from a consent list item. */
export function consentActivity(consent: Consent): ActivityItem[] {
  const base = {
    datasetId: consent.datasetId,
    grantee: consent.grantee,
    company: consent.company,
    purposeText: consent.purposeText,
    blockNumber: null,
    transactionHash: null,
  };
  const items: ActivityItem[] = [
    {
      ...base,
      id: `consent-${consent.consentId}-${consent.grantedAt}-Granted`,
      type: "Granted",
      timestamp: consent.grantedAt,
      expiresAt: consent.expiresAt,
    },
  ];
  if (consent.revokedAt) {
    items.push({
      ...base,
      id: `consent-${consent.consentId}-${consent.revokedAt}-Revoked`,
      type: "Revoked",
      timestamp: consent.revokedAt,
    });
  }
  return items;
}

export function usageActivity(usage: Usage): ActivityItem {
  return {
    id: `usage-${usage.evidenceHash}`,
    type: "Used",
    timestamp: usage.timestamp,
    blockNumber: usage.blockNumber,
    transactionHash: usage.transactionHash,
    datasetId: usage.datasetId,
    grantee: usage.grantee,
    company: usage.company,
    purposeText: usage.purposeText,
  };
}

/** Newest first, without duplicates (e.g. an address that is both owner and grantee). */
export function mergeActivity(lists: ActivityItem[][], limit?: number): ActivityItem[] {
  const byId = new Map<string, ActivityItem>();
  for (const item of lists.flat()) {
    // Prefer the exact event (with a transaction hash) over a derived one.
    if (!byId.has(item.id) || (item.transactionHash && !byId.get(item.id)!.transactionHash)) {
      byId.set(item.id, item);
    }
  }

  const sorted = [...byId.values()].sort((a, b) => {
    const byTime = Date.parse(b.timestamp) - Date.parse(a.timestamp);
    if (byTime !== 0) return byTime;
    if (a.blockNumber && b.blockNumber && a.blockNumber !== b.blockNumber) {
      return BigInt(b.blockNumber) > BigInt(a.blockNumber) ? 1 : -1;
    }
    return 0;
  });

  return limit === undefined ? sorted : sorted.slice(0, limit);
}
