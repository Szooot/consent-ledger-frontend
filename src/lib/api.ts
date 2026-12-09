import { type Address, type Hex } from "viem";
import { env } from "@/config/env";
import { type Category } from "./categories";
import { withPurposeText } from "./purposes";

// ---------------------------------------------------------------------------
// Types mirroring consent-ledger-backend responses
// ---------------------------------------------------------------------------

export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface CompanySummary {
  name: string;
  verified: boolean;
}

export interface Dataset {
  datasetId: string;
  owner: Address;
  category: Category;
  cidDigest: Hex;
  active: boolean;
  /** Whether the key service holds the dataset's AES key. */
  hasKey: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  createdTransaction: Hex;
}

export interface DatasetEvent {
  type: "Registered" | "Updated" | "Deleted";
  blockNumber: string;
  transactionHash: Hex;
  timestamp: string;
  cidDigest: Hex | null;
}

export interface DatasetDetails extends Dataset {
  history: DatasetEvent[];
}

/** Computed by the backend at read time. */
export type ConsentStatus = "Valid" | "Expired" | "Revoked" | "DatasetDeleted";

export interface Consent {
  consentId: Hex;
  datasetId: string;
  owner: Address | null;
  grantee: Address;
  company: CompanySummary | null;
  purpose: Hex;
  purposeText: string | null;
  /** null: never expires. */
  expiresAt: string | null;
  status: ConsentStatus;
  grantedAt: string;
  revokedAt: string | null;
  grantsCount: number;
}

export interface ConsentEvent {
  type: "Granted" | "Revoked";
  blockNumber: string;
  transactionHash: Hex;
  timestamp: string;
  expiresAt: string | null;
}

export interface ConsentDetails extends Consent {
  usagesCount: number;
  history: ConsentEvent[];
}

export interface Usage {
  evidenceHash: Hex;
  consentId: Hex;
  datasetId: string;
  grantee: Address;
  company: CompanySummary | null;
  purpose: Hex;
  purposeText: string | null;
  blockNumber: string;
  transactionHash: Hex;
  timestamp: string;
}

export interface IndexerStatus {
  chainId: number;
  runners: { runner: string; version: number; lastIndexedBlock: string; lastRunAt: string }[];
}

export interface Company {
  address: Address;
  name: string;
  description: string | null;
  domain: string | null;
  verified: boolean;
  verifiedAt: string | null;
  verificationMethod: "Dns" | "Admin" | null;
}

export interface OwnCompany extends Company {
  dnsRecord: { name: string; type: "TXT"; value: string } | null;
}

export interface LoginResult {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  address: Address;
}

export interface RelayResult {
  txHash: Hex;
  blockNumber: string;
}

export interface AccessResult {
  requestId: string;
  evidenceHash: Hex;
  txHash: Hex;
  key: Hex;
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

const CONTRACT_ERRORS: Record<string, string> = {
  SignatureExpired: "The signature expired before it was submitted. Please sign again.",
  InvalidSigner: "The signature doesn't come from the dataset owner.",
  DatasetNotFound: "This dataset doesn't exist.",
  DatasetNotActive: "This dataset was deleted.",
  EmptyCidDigest: "The file fingerprint is empty.",
  InvalidGrantee: "The recipient address is invalid.",
  EmptyPurpose: "The purpose can't be empty.",
  InvalidExpiry: "The expiry date must be in the future.",
  ConsentNotFound: "This consent doesn't exist.",
  ConsentAlreadyRevoked: "This consent is already revoked.",
  NoValidConsent: "There is no valid consent for this dataset and purpose.",
  InvalidNonce: "The signature was already used. Please sign again.",
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function errorFromResponse(status: number, body: unknown): ApiError {
  const data = (typeof body === "object" && body !== null ? body : {}) as {
    message?: string | string[];
    error?: string;
    errors?: { path: string; message: string }[];
  };

  if (data.error && CONTRACT_ERRORS[data.error]) {
    return new ApiError(CONTRACT_ERRORS[data.error], status, data.error, body);
  }

  if (data.errors?.length) {
    const details = data.errors.map((e) => (e.path ? `${e.path}: ${e.message}` : e.message));
    return new ApiError(details.join(", "), status, "ValidationError", body);
  }

  const message = Array.isArray(data.message) ? data.message.join(", ") : data.message;
  const fallback =
    status === 429
      ? "Too many requests. Wait a minute and try again."
      : status === 401
        ? "Your session expired. Please sign in again."
        : `Request failed (${status})`;

  return new ApiError(message ?? fallback, status, data.error, body);
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  token?: string;
  query?: Query;
  signal?: AbortSignal;
}

function toJson(value: unknown) {
  return JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? v.toString() : v));
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const url = new URL(`${env.apiUrl}${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body !== undefined ? toJson(options.body) : undefined,
      signal: options.signal,
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(`Can't reach the Consent Ledger API at ${env.apiUrl}`, 0, "NetworkError");
  }

  const text = await response.text();
  const body: unknown = text ? JSON.parse(text) : undefined;

  if (!response.ok) {
    throw errorFromResponse(response.status, body);
  }
  return body as T;
}

export const api = {
  auth: {
    nonce: () => request<{ nonce: string }>("/auth/nonce"),
    login: (message: string, signature: Hex) =>
      request<LoginResult>("/auth/login", { method: "POST", body: { message, signature } }),
  },

  relay: {
    register: (body: {
      owner: Address;
      cidDigest: Hex;
      category: number;
      deadline: bigint;
      signature: Hex;
    }) =>
      request<RelayResult & { datasetId: string }>("/relay/register", {
        method: "POST",
        body,
      }),
    update: (body: { datasetId: bigint; cidDigest: Hex; deadline: bigint; signature: Hex }) =>
      request<RelayResult>("/relay/update", { method: "POST", body }),
    delete: (body: { datasetId: bigint; deadline: bigint; signature: Hex }) =>
      request<RelayResult>("/relay/delete", { method: "POST", body }),
    grant: (body: {
      datasetId: bigint;
      grantee: Address;
      purpose: Hex;
      purposeText: string;
      expiresAt: bigint;
      deadline: bigint;
      signature: Hex;
    }) => request<RelayResult & { consentId: Hex }>("/relay/grant", { method: "POST", body }),
    revoke: (body: {
      datasetId: bigint;
      grantee: Address;
      purpose: Hex;
      deadline: bigint;
      signature: Hex;
    }) => request<RelayResult & { consentId: Hex }>("/relay/revoke", { method: "POST", body }),
  },

  keys: {
    store: (token: string, datasetId: bigint | string, key: Hex) =>
      request<{ datasetId: string }>("/keys", {
        method: "POST",
        token,
        body: { datasetId: datasetId.toString(), key },
      }),
    access: (token: string, datasetId: bigint | string, purpose: Hex) =>
      request<AccessResult>("/access", {
        method: "POST",
        token,
        body: { datasetId: datasetId.toString(), purpose },
      }),
  },

  companies: {
    list: (query: { q?: string; includeUnverified?: boolean } = {}) =>
      request<Company[]>("/companies", { query }),
    get: (address: Address) => request<Company>(`/companies/${address}`),
    getOwn: (token: string) => request<OwnCompany>("/companies/me", { token }),
    upsertOwn: (token: string, body: { name: string; description?: string; domain?: string }) =>
      request<OwnCompany>("/companies/me", { method: "PUT", token, body }),
    verifyOwn: (token: string) =>
      request<OwnCompany>("/companies/me/verify", { method: "POST", token }),
  },

  ledger: {
    indexerStatus: () => request<IndexerStatus>("/status/indexer"),
    datasets: (query: {
      owner?: string;
      category?: Category;
      active?: boolean;
      limit?: number;
      offset?: number;
    }) => request<Page<Dataset>>("/datasets", { query }),
    dataset: (datasetId: string) => request<DatasetDetails>(`/datasets/${datasetId}`),
    consents: (query: {
      datasetId?: string;
      owner?: string;
      grantee?: string;
      purpose?: Hex;
      status?: ConsentStatus;
      limit?: number;
      offset?: number;
    }) => request<Page<Consent>>("/consents", { query }).then(withPurposeTexts),
    consent: (consentId: string) =>
      request<ConsentDetails>(`/consents/${consentId}`).then(withPurposeText),
    usages: (query: {
      datasetId?: string;
      owner?: string;
      grantee?: string;
      consentId?: string;
      limit?: number;
      offset?: number;
    }) => request<Page<Usage>>("/usages", { query }).then(withPurposeTexts),
  },
};

function withPurposeTexts<T extends { purpose: Hex; purposeText: string | null }>(page: Page<T>): Page<T> {
  return { ...page, items: page.items.map(withPurposeText) };
}

export function isNotFound(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}
