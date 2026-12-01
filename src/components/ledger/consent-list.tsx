"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { type ReactNode } from "react";
import { Skeleton } from "@/components/ui/primitives";
import { type Consent } from "@/lib/api";
import { formatDate, shortHash } from "@/lib/format";
import { CategoryBadge, ConsentStatusBadge } from "./badges";
import { AddressLink } from "./links";

export function purposeLabel(consent: Pick<Consent, "purposeText" | "purpose">) {
  return consent.purposeText ?? `Purpose ${shortHash(consent.purpose)}`;
}

export function ConsentList({
  consents,
  loading,
  perspective,
  actions,
  empty,
}: {
  consents: Consent[] | undefined;
  loading?: boolean;
  /** "owner" shows who received the consent, "grantee" shows the dataset. */
  perspective: "owner" | "grantee";
  actions?: (consent: Consent) => ReactNode;
  empty?: ReactNode;
}) {
  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-[72px]" />
        ))}
      </div>
    );
  }

  if (!consents?.length) return <>{empty}</>;

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line">
      {consents.map((consent) => (
        <li
          key={consent.consentId}
          className="group flex flex-col gap-3 bg-surface-1 px-4 py-4 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center"
        >
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/consents/${consent.consentId}`}
                className="truncate font-semibold hover:text-accent-1"
                title={consent.purposeText ?? consent.purpose}
              >
                {purposeLabel(consent)}
              </Link>
              <ConsentStatusBadge status={consent.status} />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-2">
              {perspective === "owner" ? (
                <span className="inline-flex items-center gap-1.5">
                  to <AddressLink address={consent.grantee} company={consent.granteeCompany} />
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  Dataset #{consent.datasetId}
                  {consent.category && <CategoryBadge category={consent.category} />}
                </span>
              )}
              <span>
                {consent.status === "revoked"
                  ? `revoked ${formatDate(consent.revokedAt)}`
                  : consent.expiresAt
                    ? `${consent.status === "expired" ? "expired" : "until"} ${formatDate(consent.expiresAt)}`
                    : "no expiry"}
              </span>
              <span>
                {consent.usagesCount} {consent.usagesCount === 1 ? "use" : "uses"}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {actions?.(consent)}
            <Link
              href={`/consents/${consent.consentId}`}
              className="hidden text-neutral-3 group-hover:text-neutral-1 sm:block"
              aria-label="Open consent"
            >
              <ChevronRight className="size-5" />
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
