import { ArrowUpRight, BadgeCheck } from "lucide-react";
import Link from "next/link";
import { AddressAvatar } from "@/components/wallet/address-avatar";
import { explorerUrl } from "@/config/env";
import { type CompanySummary } from "@/lib/api";
import { cn } from "@/lib/cn";
import { shortAddress, shortHash } from "@/lib/format";

export function AddressLink({
  address,
  company,
  you,
  className,
  avatar = true,
}: {
  address: string;
  company?: CompanySummary | null;
  you?: boolean;
  className?: string;
  avatar?: boolean;
}) {
  return (
    <Link
      href={`/address/${address}`}
      className={cn("inline-flex min-w-0 items-center gap-2 font-medium hover:text-accent-1", className)}
      title={address}
    >
      {avatar && <AddressAvatar address={address} size={20} />}
      <span className="truncate">{company?.name ?? shortAddress(address)}</span>
      {company?.verified && (
        <BadgeCheck className="size-4 shrink-0 text-accent-1" aria-label="Verified company" />
      )}
      {you && <span className="text-xs font-normal text-neutral-3">(you)</span>}
    </Link>
  );
}

export function TxLink({ hash, className }: { hash: string; className?: string }) {
  const url = explorerUrl(`/tx/${hash}`);
  if (!url) return <span className={cn("font-mono", className)}>{shortHash(hash)}</span>;

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={cn("inline-flex items-center gap-0.5 font-mono hover:text-accent-1", className)}
    >
      {shortHash(hash)}
      <ArrowUpRight className="size-3" />
    </a>
  );
}
