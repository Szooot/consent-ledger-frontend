"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type Address, type Hex } from "viem";
import { useReadContract, useReadContracts } from "wagmi";
import { consentManager, datasetRegistry, usageLog } from "@/config/contracts";
import { env } from "@/config/env";
import { api, type ConsentStatus, isNotFound } from "@/lib/api";
import { type Category, categoryFromIndex } from "@/lib/categories";
import { useSession } from "@/providers/session";

const REFRESH_MS = 30_000;

export const ledgerKeys = {
  all: ["ledger"] as const,
  stats: () => [...ledgerKeys.all, "stats"] as const,
  activity: (params: object) => [...ledgerKeys.all, "activity", params] as const,
  datasets: (params: object) => [...ledgerKeys.all, "datasets", params] as const,
  dataset: (id: string) => [...ledgerKeys.all, "dataset", id] as const,
  consents: (params: object) => [...ledgerKeys.all, "consents", params] as const,
  consent: (id: string) => [...ledgerKeys.all, "consent", id] as const,
  usages: (params: object) => [...ledgerKeys.all, "usages", params] as const,
  companies: (params: object) => ["companies", params] as const,
  ownCompany: (address: string | undefined) => ["companies", "me", address] as const,
};

export function useStats() {
  return useQuery({
    queryKey: ledgerKeys.stats(),
    queryFn: api.ledger.stats,
    refetchInterval: REFRESH_MS,
  });
}

export function useActivity(params: { address?: string; datasetId?: string; consentId?: string; limit?: number }) {
  return useQuery({
    queryKey: ledgerKeys.activity(params),
    queryFn: () => api.ledger.activity(params),
    refetchInterval: REFRESH_MS,
  });
}

export function useDatasets(
  params: { owner?: string; category?: Category; active?: boolean; limit?: number; offset?: number },
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ledgerKeys.datasets(params),
    queryFn: () => api.ledger.datasets(params),
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

export function useDataset(datasetId: string) {
  return useQuery({
    queryKey: ledgerKeys.dataset(datasetId),
    queryFn: async () => {
      try {
        return await api.ledger.dataset(datasetId);
      } catch (error) {
        // Not indexed (yet): the page falls back to on-chain data.
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    refetchInterval: REFRESH_MS,
  });
}

export function useConsents(
  params: {
    datasetId?: string;
    grantee?: string;
    owner?: string;
    status?: ConsentStatus;
    limit?: number;
    offset?: number;
  },
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ledgerKeys.consents(params),
    queryFn: () => api.ledger.consents(params),
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

export function useConsent(consentId: string) {
  return useQuery({
    queryKey: ledgerKeys.consent(consentId),
    queryFn: async () => {
      try {
        return await api.ledger.consent(consentId);
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    refetchInterval: REFRESH_MS,
  });
}

export function useUsages(
  params: { datasetId?: string; consentId?: string; grantee?: string; owner?: string; limit?: number; offset?: number },
  options: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ledgerKeys.usages(params),
    queryFn: () => api.ledger.usages(params),
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

export function useCompanies(params: { q?: string; includeUnverified?: boolean } = {}) {
  return useQuery({
    queryKey: ledgerKeys.companies(params),
    queryFn: () => api.companies.list(params),
    staleTime: 60_000,
  });
}

export function useCompany(address: Address | null | undefined) {
  return useQuery({
    queryKey: ["companies", "one", address],
    queryFn: async () => {
      try {
        return await api.companies.get(address!);
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    enabled: Boolean(address),
    staleTime: 60_000,
  });
}

/** The signed-in address's own company profile; null when there is none yet. */
export function useOwnCompany() {
  const { session } = useSession();

  return useQuery({
    queryKey: ledgerKeys.ownCompany(session?.address),
    queryFn: async () => {
      try {
        return await api.companies.getOwn(session!.token);
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    },
    enabled: Boolean(session),
  });
}

// ---------------------------------------------------------------------------
// Live on-chain reads: the source of truth, without the indexer's delay
// ---------------------------------------------------------------------------

export interface OnchainDataset {
  owner: Address;
  createdAt: Date;
  category: Category;
  active: boolean;
  cidDigest: Hex;
}

export function useOnchainDataset(datasetId: string | undefined) {
  const query = useReadContract({
    ...datasetRegistry,
    chainId: env.chain.id,
    functionName: "getDataset",
    args: datasetId !== undefined ? [BigInt(datasetId)] : undefined,
    query: { enabled: datasetId !== undefined, retry: false, refetchInterval: REFRESH_MS },
  });

  const data: OnchainDataset | null | undefined = query.data
    ? {
        owner: query.data.owner,
        createdAt: new Date(Number(query.data.createdAt) * 1000),
        category: categoryFromIndex(query.data.category),
        active: query.data.active,
        cidDigest: query.data.cidDigest,
      }
    : query.isError
      ? null
      : undefined;

  return { ...query, data };
}

export function useOnchainConsent(
  params: { datasetId: string; grantee: Address; purpose: Hex } | null,
) {
  const args = params ? ([BigInt(params.datasetId), params.grantee, params.purpose] as const) : undefined;

  const query = useReadContracts({
    allowFailure: false,
    contracts: args
      ? [
          { ...consentManager, chainId: env.chain.id, functionName: "getConsent", args },
          { ...consentManager, chainId: env.chain.id, functionName: "hasValidConsent", args },
          { ...usageLog, chainId: env.chain.id, functionName: "getUsageCount", args },
        ]
      : [],
    query: { enabled: Boolean(args), refetchInterval: REFRESH_MS },
  });

  const [consent, valid, usageCount] = (query.data ?? []) as [
    { grantedAt: bigint; expiresAt: bigint; revokedAt: bigint } | undefined,
    boolean | undefined,
    bigint | undefined,
  ];

  return {
    ...query,
    data:
      consent !== undefined
        ? {
            grantedAt: consent.grantedAt > 0n ? new Date(Number(consent.grantedAt) * 1000) : null,
            expiresAt: consent.expiresAt > 0n ? new Date(Number(consent.expiresAt) * 1000) : null,
            revokedAt: consent.revokedAt > 0n ? new Date(Number(consent.revokedAt) * 1000) : null,
            valid: Boolean(valid),
            usageCount: Number(usageCount ?? 0n),
          }
        : undefined,
  };
}
