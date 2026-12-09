"use client";

import { CheckCircle2, ShieldOff, Trash2 } from "lucide-react";
import { useState } from "react";
import { type Address, type Hex } from "viem";
import { Button } from "@/components/ui/button";
import { Modal, Steps } from "@/components/ui/modal";
import { useLedgerActions } from "@/hooks/use-ledger-actions";
import { useSteps } from "@/hooks/use-steps";
import { useRelayPending } from "@/lib/relay-nonces";

function SignedActionModal({
  open,
  onClose,
  title,
  icon,
  intro,
  confirmLabel,
  confirmText,
  doneTitle,
  doneText,
  action,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  icon: React.ReactNode;
  intro: React.ReactNode;
  confirmLabel: string;
  /** When set, the user has to tick a checkbox with this text first. */
  confirmText?: string;
  doneTitle: string;
  doneText: string;
  action: (options: { onSigned: () => void }) => Promise<unknown>;
}) {
  const steps = useSteps(["sign", "relay"] as const);
  const [phase, setPhase] = useState<"confirm" | "progress" | "done">("confirm");
  const [checked, setChecked] = useState(false);
  const relayPending = useRelayPending();

  function close() {
    if (steps.running) return;
    onClose();
    setTimeout(() => {
      steps.reset();
      setPhase("confirm");
      setChecked(false);
    }, 200);
  }

  async function submit() {
    setPhase("progress");
    const ok = await steps.execute(async () => {
      await steps.runSigned("sign", "relay", action);
    });
    if (ok) setPhase("done");
  }

  return (
    <Modal open={open} onClose={close} title={title} dismissible={!steps.running}>
      {phase === "confirm" && (
        <div className="space-y-5">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-critical-2 text-critical">{icon}</div>
          <div className="space-y-2 text-sm text-neutral-2">{intro}</div>
          {confirmText && (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-surface-2 p-3 text-sm">
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => setChecked(event.target.checked)}
                className="mt-0.5 size-4 accent-[var(--critical)]"
              />
              {confirmText}
            </label>
          )}
          <Button
            size="lg"
            variant="danger"
            disabled={(Boolean(confirmText) && !checked) || relayPending}
            onClick={submit}
          >
            {confirmLabel}
          </Button>
        </div>
      )}

      {phase === "progress" && (
        <div className="space-y-4">
          <Steps
            steps={[
              { label: "Sign in your wallet", description: "EIP-712 message, no gas", state: steps.states.sign },
              { label: "Record on-chain", description: "The relayer submits the transaction", state: steps.states.relay },
            ]}
          />
          {steps.error && (
            <div className="space-y-3 rounded-2xl bg-critical-2 p-4 text-sm">
              <p className="text-critical">{steps.error}</p>
              <Button size="sm" disabled={relayPending} onClick={submit}>
                Try again
              </Button>
            </div>
          )}
        </div>
      )}

      {phase === "done" && (
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <CheckCircle2 className="size-14 text-success" />
          <div className="space-y-1">
            <p className="text-lg font-semibold">{doneTitle}</p>
            <p className="text-sm text-neutral-2">{doneText}</p>
          </div>
          <Button size="lg" onClick={close}>
            Done
          </Button>
        </div>
      )}
    </Modal>
  );
}

export function RevokeConsentModal({
  open,
  onClose,
  consent,
}: {
  open: boolean;
  onClose: () => void;
  consent: { datasetId: string; grantee: Address; purpose: Hex; purposeText: string | null; granteeName?: string };
}) {
  const actions = useLedgerActions();
  const who = consent.granteeName ?? "The recipient";

  return (
    <SignedActionModal
      open={open}
      onClose={onClose}
      title="Revoke consent"
      icon={<ShieldOff className="size-6" />}
      intro={
        <>
          <p>
            {who} will no longer receive the key of dataset #{consent.datasetId} for “
            {consent.purposeText ?? "this purpose"}”.
          </p>
          <p>
            Uses that already happened stay in the audit log. A copy the company already decrypted
            can&apos;t be recalled, but any further use is provably unauthorized.
          </p>
        </>
      }
      confirmLabel="Sign & revoke"
      doneTitle="Consent revoked"
      doneText="The key service now refuses this recipient for this purpose."
      action={(options) =>
        actions.revokeConsent(
          {
            datasetId: consent.datasetId,
            grantee: consent.grantee,
            purpose: consent.purpose,
            label: consent.purposeText ?? undefined,
          },
          options,
        )
      }
    />
  );
}

export function DeleteDatasetModal({
  open,
  onClose,
  datasetId,
}: {
  open: boolean;
  onClose: () => void;
  datasetId: string;
}) {
  const actions = useLedgerActions();

  return (
    <SignedActionModal
      open={open}
      onClose={onClose}
      title={`Delete dataset #${datasetId}`}
      icon={<Trash2 className="size-6" />}
      intro={
        <>
          <p>
            All consents for this dataset stop being valid and the key service destroys its key
            (crypto-shredding), so the encrypted file becomes unreadable for everyone.
          </p>
          <p>The registration and its history stay on-chain for the audit trail.</p>
        </>
      }
      confirmText="I understand this can't be undone"
      confirmLabel="Sign & delete"
      doneTitle="Dataset deleted"
      doneText="The key is destroyed as soon as the indexer processes the finalized block."
      action={(options) => actions.deleteDataset({ datasetId }, options)}
    />
  );
}
