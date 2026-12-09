"use client";

import { AlertTriangle, BadgeCheck, CheckCircle2, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { type Address, getAddress, isAddress, isAddressEqual } from "viem";
import { useConnection } from "wagmi";
import { AddressAvatar } from "@/components/wallet/address-avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { Modal, Steps } from "@/components/ui/modal";
import { Field, Input, SegmentedControl, Skeleton } from "@/components/ui/primitives";
import { useCompanies, useCompany } from "@/hooks/use-ledger";
import { useLedgerActions } from "@/hooks/use-ledger-actions";
import { useNow } from "@/hooks/use-now";
import { useSteps } from "@/hooks/use-steps";
import { type Company } from "@/lib/api";
import { cn } from "@/lib/cn";
import { purposeHash } from "@/lib/eip712";
import { formatDate, shortAddress, shortHash } from "@/lib/format";

const EXPIRY_PRESETS = [
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "1 year" },
  { value: "custom", label: "Custom" },
] as const;

type ExpiryPreset = (typeof EXPIRY_PRESETS)[number]["value"];

const PURPOSE_IDEAS = [
  "Train model",
  "Fine-tune a language model",
  "Evaluate model quality",
  "Statistical research",
];

function addDays(from: number, days: number) {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  date.setHours(23, 59, 59, 0);
  return date;
}

export function GrantConsentModal({
  datasetId,
  open,
  onClose,
}: {
  datasetId: string;
  open: boolean;
  onClose: () => void;
}) {
  const { address } = useConnection();
  const actions = useLedgerActions();
  const steps = useSteps(["sign", "relay"] as const);

  const [recipientMode, setRecipientMode] = useState<"companies" | "address">("companies");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Company | null>(null);
  const [manualAddress, setManualAddress] = useState("");
  const [purposeText, setPurposeText] = useState("");
  const [preset, setPreset] = useState<ExpiryPreset>("90");
  const [customDate, setCustomDate] = useState("");
  const [phase, setPhase] = useState<"form" | "progress" | "done">("form");
  const [consentId, setConsentId] = useState<string | null>(null);

  const now = useNow();
  const companies = useCompanies({ q: search || undefined });

  const manualValid = isAddress(manualAddress.trim());
  const manualGrantee = manualValid ? getAddress(manualAddress.trim()) : null;
  const manualProfile = useCompany(recipientMode === "address" ? manualGrantee : null);

  const grantee: Address | null = recipientMode === "companies" ? (selected?.address ?? null) : manualGrantee;
  const granteeLabel =
    recipientMode === "companies" ? selected?.name : (manualProfile.data?.name ?? (manualGrantee ? shortAddress(manualGrantee) : undefined));

  const expiresAt = useMemo(() => {
    if (preset !== "custom") return addDays(now, Number(preset));
    if (!customDate) return null;
    const date = new Date(`${customDate}T23:59:59`);
    return Number.isNaN(date.getTime()) ? null : date;
  }, [preset, customDate, now]);

  const trimmedPurpose = purposeText.trim();
  const expiryValid = expiresAt !== null && expiresAt.getTime() > now;
  const isSelf = grantee !== null && address !== undefined && isAddressEqual(grantee, address);
  const canSubmit = grantee !== null && trimmedPurpose.length > 0 && trimmedPurpose.length <= 1000 && expiryValid;

  function reset() {
    setRecipientMode("companies");
    setSearch("");
    setSelected(null);
    setManualAddress("");
    setPurposeText("");
    setPreset("90");
    setCustomDate("");
    setPhase("form");
    setConsentId(null);
    steps.reset();
  }

  function close() {
    if (steps.running) return;
    onClose();
    setTimeout(reset, 200);
  }

  async function submit() {
    if (!grantee || !expiresAt) return;
    setPhase("progress");
    const ok = await steps.execute(async () => {
      const result = await steps.runSigned("sign", "relay", (options) =>
        actions.grantConsent(
          { datasetId, grantee, granteeLabel, purposeText: trimmedPurpose, expiresAt },
          options,
        ),
      );
      setConsentId(result.consentId);
    });
    if (ok) setPhase("done");
  }

  return (
    <Modal open={open} onClose={close} title="Grant consent" dismissible={!steps.running}>
      {phase === "form" && (
        <div className="space-y-5">
          {/* Recipient */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-neutral-2">Who may use dataset #{datasetId}?</p>
              <SegmentedControl
                value={recipientMode}
                onChange={setRecipientMode}
                options={[
                  { value: "companies", label: "Companies" },
                  { value: "address", label: "Address" },
                ]}
              />
            </div>

            {recipientMode === "companies" ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-neutral-3" />
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search verified companies"
                    className="pl-10"
                  />
                </div>
                <div className="scrollbar-thin max-h-56 space-y-1 overflow-y-auto">
                  {companies.isLoading ? (
                    <Skeleton className="h-14" />
                  ) : companies.isError ? (
                    <p className="px-2 py-4 text-center text-sm text-critical">Couldn&apos;t load companies</p>
                  ) : companies.data?.length ? (
                    companies.data.map((company) => (
                      <button
                        key={company.address}
                        type="button"
                        onClick={() => setSelected(company)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors",
                          selected?.address === company.address
                            ? "border-accent-1 bg-accent-2"
                            : "border-transparent hover:bg-surface-2",
                        )}
                      >
                        <AddressAvatar address={company.address} size={36} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1 text-sm font-semibold">
                            {company.name}
                            <BadgeCheck className="size-4 text-accent-1" />
                          </span>
                          <span className="block truncate text-xs text-neutral-2">
                            {company.domain ?? shortAddress(company.address)}
                          </span>
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="px-2 py-4 text-center text-sm text-neutral-3">
                      No verified companies{search && " match your search"}. You can enter an address instead.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <Input
                  value={manualAddress}
                  onChange={(event) => setManualAddress(event.target.value)}
                  placeholder="0x…"
                  className="font-mono text-sm"
                />
                {manualAddress && !manualValid && <p className="text-xs text-critical">Not a valid address</p>}
                {manualGrantee &&
                  (manualProfile.data?.verified ? (
                    <p className="flex items-center gap-1 text-xs text-accent-1">
                      <BadgeCheck className="size-3.5" /> {manualProfile.data.name}, verified company
                    </p>
                  ) : (
                    <p className="flex items-start gap-1.5 text-xs text-warning">
                      <AlertTriangle className="mt-px size-3.5 shrink-0" />
                      {manualProfile.data
                        ? `${manualProfile.data.name} hasn't verified its identity yet.`
                        : "This address has no company profile. Make sure you know who controls it."}
                    </p>
                  ))}
              </div>
            )}
            {isSelf && <p className="text-xs text-warning">That&apos;s your own address.</p>}
          </div>

          {/* Purpose */}
          <Field
            label="For what purpose?"
            hint={
              trimmedPurpose ? (
                <span className="font-mono">purpose = keccak256(text) = {shortHash(purposeHash(trimmedPurpose))}</span>
              ) : (
                "Be specific: the consent covers exactly this text, e.g. a model name and version."
              )
            }
          >
            <Input
              value={purposeText}
              onChange={(event) => setPurposeText(event.target.value)}
              placeholder="Train model Atlas v2"
              maxLength={1000}
            />
          </Field>
          <div className="-mt-3 flex flex-wrap gap-1.5">
            {PURPOSE_IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => setPurposeText(idea === "Train model" ? "Train model " : idea)}
                className="rounded-full bg-surface-3 px-2.5 py-1 text-xs text-neutral-2 hover:text-neutral-1"
              >
                {idea}
              </button>
            ))}
          </div>

          {/* Expiry */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-neutral-2">Until when?</p>
            <SegmentedControl
              className="w-full [&>button]:flex-1 [&>button]:justify-center"
              value={preset}
              onChange={setPreset}
              options={EXPIRY_PRESETS.map((option) => ({ value: option.value, label: option.label }))}
            />
            {preset === "custom" && (
              <Input
                type="date"
                value={customDate}
                min={new Date(now + 86_400_000).toISOString().slice(0, 10)}
                onChange={(event) => setCustomDate(event.target.value)}
              />
            )}
            {expiresAt && (
              <p className={cn("text-xs", expiryValid ? "text-neutral-3" : "text-critical")}>
                {expiryValid ? `Valid until ${formatDate(expiresAt)}, unless you revoke it earlier.` : "Pick a future date."}
              </p>
            )}
          </div>

          <Button size="lg" disabled={!canSubmit || actions.relayPending} onClick={submit}>
            Sign consent
          </Button>
        </div>
      )}

      {phase === "progress" && (
        <div className="space-y-4">
          <div className="space-y-1 rounded-2xl bg-surface-2 p-4 text-sm">
            <p>
              <span className="text-neutral-2">To:</span> <b>{granteeLabel}</b>
            </p>
            <p>
              <span className="text-neutral-2">Purpose:</span> “{trimmedPurpose}”
            </p>
            <p>
              <span className="text-neutral-2">Until:</span> {formatDate(expiresAt)}
            </p>
          </div>
          <Steps
            steps={[
              { label: "Sign the consent", description: "Your wallet shows exactly what you approve", state: steps.states.sign },
              { label: "Record on-chain", description: "The relayer submits it and pays the gas", state: steps.states.relay },
            ]}
          />
          {steps.error && (
            <div className="space-y-3 rounded-2xl bg-critical-2 p-4 text-sm">
              <p className="text-critical">{steps.error}</p>
              <div className="flex gap-2">
                <Button size="sm" disabled={actions.relayPending} onClick={submit}>
                  Try again
                </Button>
                <Button size="sm" variant="ghost" onClick={() => { steps.reset(); setPhase("form"); }}>
                  Back
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {phase === "done" && (
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <CheckCircle2 className="size-14 text-success" />
          <div className="space-y-1">
            <p className="text-lg font-semibold">Consent granted</p>
            <p className="text-sm text-neutral-2">
              {granteeLabel} can now request the key for “{trimmedPurpose}” until {formatDate(expiresAt)}.
              Every access will be logged on-chain.
            </p>
          </div>
          {consentId && (
            <ButtonLink size="lg" href={`/consents/${consentId}`} onClick={close}>
              View consent
            </ButtonLink>
          )}
        </div>
      )}
    </Modal>
  );
}
