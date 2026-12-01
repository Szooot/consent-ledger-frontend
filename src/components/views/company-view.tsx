"use client";

import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, BadgeCheck, Globe } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { WalletGate } from "@/components/ledger/gates";
import { AddressAvatar } from "@/components/wallet/address-avatar";
import { Button } from "@/components/ui/button";
import { Badge, Card, CopyButton, Field, Input, Skeleton, Textarea } from "@/components/ui/primitives";
import { ledgerKeys, useOwnCompany } from "@/hooks/use-ledger";
import { useAuthedCall } from "@/hooks/use-ledger-actions";
import { api, ApiError, type OwnCompany } from "@/lib/api";
import { describeError } from "@/lib/errors";
import { formatDate, shortAddress } from "@/lib/format";
import { useSession } from "@/providers/session";
import { PageHeader } from "./page-header";

export function CompanyView() {
  return (
    <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6 sm:py-12">
      <WalletGate
        requireSession
        title="Company profile"
        description="Connect the wallet your company uses to receive consents."
      >
        <CompanyProfile />
      </WalletGate>
    </div>
  );
}

function CompanyProfile() {
  const { session } = useSession();
  const own = useOwnCompany();

  return (
    <div className="space-y-8">
      <PageHeader
        title="Company profile"
        description="Data owners stay pseudonymous, companies don't: owners have to know who they grant consent to. Your profile is public and listed once verified."
      />
      {own.isLoading ? (
        <Skeleton className="h-96 rounded-[20px]" />
      ) : own.isError ? (
        <p className="rounded-2xl bg-critical-2 p-4 text-sm text-critical">{describeError(own.error)}</p>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
          <ProfileForm
            // Remount with fresh field values whenever the saved profile changes.
            key={JSON.stringify([own.data?.name, own.data?.domain, own.data?.description])}
            company={own.data ?? null}
          />
          <div className="space-y-6">
            <VerificationCard company={own.data ?? null} />
            {own.data && session && <PreviewCard company={own.data} />}
          </div>
        </div>
      )}
    </div>
  );
}

function ProfileForm({ company }: { company: OwnCompany | null }) {
  const queryClient = useQueryClient();
  const authed = useAuthedCall();
  const { session } = useSession();
  const [name, setName] = useState(company?.name ?? "");
  const [domain, setDomain] = useState(company?.domain ?? "");
  const [description, setDescription] = useState(company?.description ?? "");
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const identityChanges =
    company?.verified && (name.trim() !== company.name || (domain.trim() || null) !== company.domain);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const updated = await authed((token) =>
        api.companies.upsertOwn(token, {
          name: name.trim(),
          domain: domain.trim() || undefined,
          description: description.trim() || undefined,
        }),
      );
      queryClient.setQueryData(ledgerKeys.ownCompany(session?.address), updated);
      void queryClient.invalidateQueries({ queryKey: ["companies"] });
      toast.success(company ? "Profile updated" : "Profile created");
    } catch (error) {
      if (error instanceof ApiError && error.code === "ValidationError") {
        const body = error.body as { errors?: { path: string; message: string }[] };
        setErrors(Object.fromEntries((body.errors ?? []).map((e) => [e.path, e.message])));
      }
      toast.error(describeError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="space-y-5 p-6">
      <h2 className="text-lg font-semibold">{company ? "Edit profile" : "Create profile"}</h2>
      <form className="space-y-4" onSubmit={save}>
        <Field label="Company name" error={errors.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Atlas AI Ltd." maxLength={100} required />
        </Field>
        <Field
          label="Domain"
          hint="Used for DNS verification, without https:// or a path."
          error={errors.domain}
        >
          <Input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="atlas-ai.com"
            autoCapitalize="off"
            spellCheck={false}
          />
        </Field>
        <Field label="What you use data for" error={errors.description}>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="We train medical imaging models for early cancer detection…"
            maxLength={1000}
          />
        </Field>
        {identityChanges && (
          <p className="flex items-start gap-2 rounded-xl bg-warning-2 px-3 py-2 text-xs text-warning">
            <AlertTriangle className="mt-px size-3.5 shrink-0" />
            Changing the name or domain removes your verification until you verify again.
          </p>
        )}
        <Button type="submit" size="lg" loading={saving} disabled={!name.trim()}>
          {company ? "Save changes" : "Create profile"}
        </Button>
      </form>
    </Card>
  );
}

function VerificationCard({ company }: { company: OwnCompany | null }) {
  const queryClient = useQueryClient();
  const authed = useAuthedCall();
  const { session } = useSession();
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!company) {
    return (
      <Card className="space-y-2 p-6">
        <h2 className="font-semibold">Verification</h2>
        <p className="text-sm text-neutral-2">Create your profile first, then verify it with a DNS record.</p>
      </Card>
    );
  }

  if (company.verified) {
    return (
      <Card className="space-y-3 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Verification</h2>
          <Badge tone="accent">
            <BadgeCheck className="size-3.5" /> Verified
          </Badge>
        </div>
        <p className="text-sm text-neutral-2">
          Verified {company.verificationMethod === "Dns" ? "through DNS" : "by an administrator"} on{" "}
          {formatDate(company.verifiedAt)}. Data owners can find you when granting consent.
        </p>
      </Card>
    );
  }

  async function verify() {
    setVerifying(true);
    setError(null);
    try {
      const updated = await authed((token) => api.companies.verifyOwn(token));
      queryClient.setQueryData(ledgerKeys.ownCompany(session?.address), updated);
      void queryClient.invalidateQueries({ queryKey: ["companies"] });
      toast.success("Your company is verified");
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setVerifying(false);
    }
  }

  return (
    <Card className="space-y-4 p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Verification</h2>
        <Badge tone="warning">Not verified</Badge>
      </div>

      {company.dnsRecord ? (
        <>
          <p className="text-sm text-neutral-2">
            Add this TXT record to <b className="text-neutral-1">{company.domain}</b>. It proves the
            domain owner controls this wallet.
          </p>
          <div className="divide-y divide-line rounded-2xl bg-surface-2 text-sm">
            {(
              [
                ["Name", company.dnsRecord.name],
                ["Type", company.dnsRecord.type],
                ["Value", company.dnsRecord.value],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-12 shrink-0 text-neutral-2">{label}</span>
                <span className="min-w-0 flex-1 font-mono text-xs break-all">{value}</span>
                <CopyButton value={value} />
              </div>
            ))}
          </div>
          {error && <p className="text-xs text-critical">{error}</p>}
          <Button className="w-full" loading={verifying} onClick={verify}>
            <Globe className="size-4" /> Check DNS record
          </Button>
          <p className="text-xs text-neutral-3">DNS changes can take a few minutes to propagate.</p>
        </>
      ) : (
        <p className="text-sm text-neutral-2">
          Add your domain to verify through DNS, or ask an administrator to verify you manually.
        </p>
      )}
    </Card>
  );
}

function PreviewCard({ company }: { company: OwnCompany }) {
  return (
    <Card className="space-y-3 p-6">
      <p className="text-xs font-medium tracking-wide text-neutral-3 uppercase">How owners see you</p>
      <div className="flex items-center gap-3">
        <AddressAvatar address={company.address} size={40} />
        <div className="min-w-0">
          <p className="flex items-center gap-1 font-semibold">
            {company.name}
            {company.verified && <BadgeCheck className="size-4 text-accent-1" />}
          </p>
          <p className="truncate text-xs text-neutral-2">{company.domain ?? shortAddress(company.address)}</p>
        </div>
      </div>
      {company.description && <p className="text-sm text-neutral-2">{company.description}</p>}
    </Card>
  );
}
