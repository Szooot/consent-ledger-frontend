"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Download, KeyRound } from "lucide-react";
import { useState } from "react";
import { type Hex } from "viem";
import { Button, ButtonLink } from "@/components/ui/button";
import { Modal, Steps } from "@/components/ui/modal";
import { Field, Input } from "@/components/ui/primitives";
import { useAuthedCall, useLedgerActions } from "@/hooks/use-ledger-actions";
import { useSteps } from "@/hooks/use-steps";
import { api } from "@/lib/api";
import { CATEGORIES, CATEGORY_META, type Category } from "@/lib/categories";
import { cn } from "@/lib/cn";
import { downloadBlob, type EncryptedFile, encryptFile } from "@/lib/crypto";
import { cidToDigest, isUploadEnabled, MAX_UPLOAD_BYTES, uploadToIpfs } from "@/lib/ipfs";
import { useSession } from "@/providers/session";
import { FilePicker } from "./file-picker";
import { TxLink } from "./links";

type Mode = { kind: "register" } | { kind: "replace"; datasetId: string };

const STEP_IDS = ["auth", "encrypt", "upload", "sign", "relay", "key"] as const;

interface FlowContext {
  encrypted?: EncryptedFile;
  cidDigest?: Hex;
  datasetId?: string;
  txHash?: Hex;
}

/**
 * Registers a new dataset or replaces the file of an existing one:
 * encrypt in the browser → IPFS → EIP-712 signature → relayer → key service.
 */
export function DatasetFileModal({
  mode,
  open,
  onClose,
}: {
  mode: Mode;
  open: boolean;
  onClose: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [phase, setPhase] = useState<"form" | "manual" | "progress" | "done">("form");
  const [manualCid, setManualCid] = useState("");
  const [cidError, setCidError] = useState<string | null>(null);
  const [flow, setFlow] = useState<FlowContext>({});

  const { ensureToken } = useSession();
  const actions = useLedgerActions();
  const authed = useAuthedCall();
  const steps = useSteps(STEP_IDS);
  const upload = useQuery({ queryKey: ["ipfs-upload-enabled"], queryFn: isUploadEnabled, staleTime: Infinity });

  const isRegister = mode.kind === "register";
  const canStart = file !== null && (!isRegister || category !== null);

  function reset() {
    setFile(null);
    setCategory(null);
    setPhase("form");
    setManualCid("");
    setCidError(null);
    setFlow({});
    steps.reset();
  }

  function close() {
    if (steps.running) return;
    onClose();
    // Let the closing animation finish before clearing the content.
    setTimeout(reset, 200);
  }

  async function run(overrides: Partial<FlowContext> = {}) {
    if (!file) return;
    setPhase("progress");

    // Work on a local copy and publish progress, so a retry resumes where it stopped
    // (e.g. only re-sends the key without registering the dataset twice).
    const ctx: FlowContext = { ...flow, ...overrides };
    const save = () => setFlow({ ...ctx });

    const ok = await steps.execute(async () => {
      await steps.run("auth", () => ensureToken());

      if (!ctx.encrypted) {
        ctx.encrypted = await steps.run("encrypt", () => encryptFile(file));
        save();
      }
      const encrypted = ctx.encrypted;

      if (!ctx.cidDigest) {
        if (!upload.data || encrypted.blob.size > MAX_UPLOAD_BYTES) {
          // No pinning service configured, or the file is over the serverless body limit:
          // the user pins the encrypted file and pastes its CID.
          steps.set("upload", "active");
          setPhase("manual");
          throw new ManualPinRequired();
        }
        ctx.cidDigest = await steps.run("upload", async () =>
          cidToDigest(await uploadToIpfs(encrypted.blob, `${encrypted.meta.name}.enc`)),
        );
        save();
      }
      const cidDigest = ctx.cidDigest;

      if (!ctx.datasetId) {
        if (mode.kind === "register") {
          const result = await steps.runSigned("sign", "relay", (options) =>
            actions.registerDataset({ cidDigest, category: category! }, options),
          );
          ctx.datasetId = result.datasetId;
          ctx.txHash = result.txHash;
        } else {
          const result = await steps.runSigned("sign", "relay", (options) =>
            actions.updateDataset({ datasetId: mode.datasetId, cidDigest }, options),
          );
          ctx.datasetId = mode.datasetId;
          ctx.txHash = result.txHash;
        }
        save();
      }
      const datasetId: string = ctx.datasetId;

      await steps.run("key", () => authed((token) => api.keys.store(token, datasetId, encrypted.key)));
    });

    if (ok) setPhase("done");
  }

  function continueWithCid() {
    try {
      const cidDigest = cidToDigest(manualCid);
      steps.set("upload", "done");
      setCidError(null);
      void run({ cidDigest });
    } catch (error) {
      setCidError(error instanceof Error ? error.message : String(error));
    }
  }

  const keyFailed = steps.states.key === "error";
  const title = isRegister ? "Register a dataset" : "Replace file";

  return (
    <Modal open={open} onClose={close} title={title} dismissible={!steps.running}>
      {phase === "form" && (
        <div className="space-y-5">
          <p className="text-sm text-neutral-2">
            {isRegister
              ? "Your file is encrypted in this browser. Only its fingerprint goes on-chain, and the key is released to companies only under a valid consent."
              : "The new file is encrypted with a new key. Existing consents stay valid and will receive the new file."}
          </p>

          <FilePicker
            file={file}
            onChange={(next) => {
              setFile(next);
              setFlow({});
            }}
          />

          {isRegister && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-neutral-2">What kind of data is it?</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {CATEGORIES.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setCategory(option)}
                    className={cn(
                      "flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-sm font-medium transition-colors",
                      category === option
                        ? "border-accent-1 bg-accent-2 text-accent-1"
                        : "border-line hover:bg-surface-2",
                    )}
                    title={CATEGORY_META[option].hint}
                  >
                    <span aria-hidden>{CATEGORY_META[option].emoji}</span>
                    {option}
                  </button>
                ))}
              </div>
              {category && CATEGORY_META[category].sensitive && (
                <p className="text-xs text-warning">
                  {category} data is a special category under GDPR Art. 9 — grant consents carefully.
                </p>
              )}
            </div>
          )}

          <Button size="lg" disabled={!canStart || actions.relayPending} onClick={() => run()}>
            {isRegister ? "Encrypt & register" : "Encrypt & replace"}
          </Button>
          <p className="text-center text-xs text-neutral-3">
            You only sign messages — the relayer pays all gas.
          </p>
        </div>
      )}

      {phase === "manual" && flow.encrypted && (
        <div className="space-y-5">
          <div className="space-y-2 rounded-2xl bg-surface-2 p-4 text-sm">
            <p className="font-semibold">Pin the encrypted file on IPFS</p>
            <p className="text-neutral-2">
              {upload.data
                ? `The encrypted file is over the ${MAX_UPLOAD_BYTES / 1024 / 1024} MB upload limit.`
                : "IPFS upload isn't configured for this app."}{" "}
              Download the encrypted file, pin it with your IPFS node or a pinning service (e.g.{" "}
              <code className="rounded bg-surface-3 px-1 text-xs">ipfs add --cid-version=1 file.enc</code>
              ), then paste its CID below.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const encrypted = flow.encrypted!;
                downloadBlob(encrypted.blob, `${encrypted.meta.name}.enc`);
              }}
            >
              <Download className="size-4" /> Download encrypted file
            </Button>
          </div>
          <Field label="CID of the pinned file" error={cidError}>
            <Input
              value={manualCid}
              onChange={(event) => setManualCid(event.target.value)}
              placeholder="bafybei… or Qm…"
              className="font-mono text-sm"
            />
          </Field>
          <Button size="lg" disabled={!manualCid.trim() || actions.relayPending} onClick={continueWithCid}>
            Continue
          </Button>
        </div>
      )}

      {phase === "progress" && (
        <div className="space-y-4">
          <Steps
            steps={[
              { label: "Verify wallet", description: "Sign in with Ethereum (free)", state: steps.states.auth },
              { label: "Encrypt file", description: "AES-256-GCM, in your browser", state: steps.states.encrypt },
              { label: upload.data ? "Upload to IPFS" : "Pin on IPFS", description: "Only ciphertext is stored", state: steps.states.upload },
              { label: isRegister ? "Sign registration" : "Sign file update", description: "EIP-712 message in your wallet, no gas", state: steps.states.sign },
              { label: "Record on-chain", description: "The relayer submits and pays for the transaction", state: steps.states.relay },
              { label: "Hand the key to the key service", description: "It is released only under a valid consent", state: steps.states.key },
            ]}
          />

          {steps.error && (
            <div className="space-y-3 rounded-2xl bg-critical-2 p-4 text-sm">
              <p className="text-critical">{steps.error}</p>
              {keyFailed && flow.encrypted && (
                <p className="text-neutral-2">
                  The dataset is registered, but the key service doesn&apos;t have its key yet, so
                  no company can open it. Retry, or keep a backup of the key until it succeeds.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={actions.relayPending} onClick={() => run()}>
                  Try again
                </Button>
                {keyFailed && flow.encrypted && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const backup = {
                        datasetId: flow.datasetId,
                        cidDigest: flow.cidDigest,
                        key: flow.encrypted!.key,
                      };
                      downloadBlob(
                        new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }),
                        `dataset-${flow.datasetId}-key.json`,
                      );
                    }}
                  >
                    <KeyRound className="size-4" /> Download key backup
                  </Button>
                )}
                {!flow.datasetId && (
                  <Button size="sm" variant="ghost" onClick={() => { steps.reset(); setPhase("form"); }}>
                    Back
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {phase === "done" && (
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <CheckCircle2 className="size-14 text-success" />
          <div className="space-y-1">
            <p className="text-lg font-semibold">
              {isRegister ? `Dataset #${flow.datasetId} registered` : "File replaced"}
            </p>
            <p className="text-sm text-neutral-2">
              Recorded on-chain{" "}
              {flow.txHash && <TxLink hash={flow.txHash} className="text-neutral-1" />}. Lists
              update once the block is finalized (~15 min).
            </p>
          </div>
          <div className="flex w-full flex-col gap-2">
            {isRegister ? (
              <ButtonLink size="lg" href={`/datasets/${flow.datasetId}`} onClick={close}>
                Open dataset & grant consent
              </ButtonLink>
            ) : (
              <Button size="lg" onClick={close}>
                Done
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

class ManualPinRequired extends Error {
  constructor() {
    super("Waiting for the CID of the pinned file");
  }
}
