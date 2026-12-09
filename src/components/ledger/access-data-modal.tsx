"use client";

import { CheckCircle2, Download, ScrollText } from "lucide-react";
import { useState } from "react";
import { type Hex } from "viem";
import { useConfig, useConnection } from "wagmi";
import { readContract } from "wagmi/actions";
import { Button } from "@/components/ui/button";
import { Modal, Steps } from "@/components/ui/modal";
import { KeyValue } from "@/components/ui/primitives";
import { datasetRegistry } from "@/config/contracts";
import { env } from "@/config/env";
import { useAuthedCall } from "@/hooks/use-ledger-actions";
import { useSteps } from "@/hooks/use-steps";
import { addLocalActivity } from "@/lib/activity";
import { type AccessResult, api } from "@/lib/api";
import { decryptFile, downloadBlob } from "@/lib/crypto";
import { formatBytes, shortHash } from "@/lib/format";
import { fetchFromIpfs } from "@/lib/ipfs";
import { useSession } from "@/providers/session";
import { TxLink } from "./links";

const STEP_IDS = ["auth", "key", "download", "decrypt"] as const;

/**
 * Company side: get the key from the key service (which checks the consent
 * on-chain and logs the access in UsageLog), fetch the ciphertext from IPFS and
 * decrypt it locally.
 */
export function AccessDataModal({
  open,
  onClose,
  consent,
}: {
  open: boolean;
  onClose: () => void;
  consent: { datasetId: string; purpose: Hex; purposeText: string | null };
}) {
  const config = useConfig();
  const { address } = useConnection();
  const { ensureToken } = useSession();
  const authed = useAuthedCall();
  const steps = useSteps(STEP_IDS);
  const [phase, setPhase] = useState<"intro" | "progress" | "done">("intro");
  const [file, setFile] = useState<File | null>(null);
  const [access, setAccess] = useState<AccessResult | null>(null);

  function close() {
    if (steps.running) return;
    onClose();
    setTimeout(() => {
      steps.reset();
      setPhase("intro");
      setFile(null);
      setAccess(null);
    }, 200);
  }

  async function run() {
    setPhase("progress");
    const ok = await steps.execute(async () => {
      await steps.run("auth", () => ensureToken());

      // Each key release is a new on-chain usage, so a retry reuses the key we already got.
      let released = access;
      if (!released) {
        released = await steps.run("key", () =>
          authed((token) => api.keys.access(token, consent.datasetId, consent.purpose)),
        );
        setAccess(released);
        if (address) {
          addLocalActivity({
            account: address,
            kind: "access",
            title: `Accessed dataset #${consent.datasetId}`,
            description: consent.purposeText ?? undefined,
            txHash: released.txHash,
            datasetId: consent.datasetId,
          });
        }
      }

      const key = released.key;
      const ciphertext = await steps.run("download", async () => {
        const dataset = await readContract(config, {
          ...datasetRegistry,
          chainId: env.chain.id,
          functionName: "getDataset",
          args: [BigInt(consent.datasetId)],
        });
        return fetchFromIpfs(dataset.cidDigest);
      });

      const decrypted = await steps.run("decrypt", () => decryptFile(ciphertext, key));
      setFile(decrypted);
      downloadBlob(decrypted, decrypted.name);
    });
    if (ok) setPhase("done");
  }

  return (
    <Modal open={open} onClose={close} title="Access data" dismissible={!steps.running}>
      {phase === "intro" && (
        <div className="space-y-5">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-warning-2 text-warning">
            <ScrollText className="size-6" />
          </div>
          <div className="space-y-2 text-sm text-neutral-2">
            <p>
              The key service checks your consent for dataset #{consent.datasetId} and “
              {consent.purposeText ?? "this purpose"}” on-chain before releasing the key.
            </p>
            <p>
              <b className="text-neutral-1">Every access is recorded in the on-chain UsageLog</b> and
              visible to the data owner and auditors. Use the data only for the consented purpose.
            </p>
          </div>
          <Button size="lg" onClick={run}>
            Request key & download
          </Button>
        </div>
      )}

      {phase === "progress" && (
        <div className="space-y-4">
          <Steps
            steps={[
              { label: "Verify wallet", description: "Sign in with Ethereum (free)", state: steps.states.auth },
              { label: "Request key", description: "Consent checked on-chain, access logged in UsageLog", state: steps.states.key },
              { label: "Download from IPFS", description: env.ipfsGatewayUrl.replace(/^https?:\/\//, ""), state: steps.states.download },
              { label: "Decrypt locally", description: "The file is decrypted in your browser", state: steps.states.decrypt },
            ]}
          />
          {steps.error && (
            <div className="space-y-3 rounded-2xl bg-critical-2 p-4 text-sm">
              <p className="text-critical">{steps.error}</p>
              <Button size="sm" onClick={run}>
                Try again
              </Button>
            </div>
          )}
        </div>
      )}

      {phase === "done" && file && access && (
        <div className="space-y-5">
          <div className="flex flex-col items-center gap-3 py-2 text-center">
            <CheckCircle2 className="size-14 text-success" />
            <p className="text-lg font-semibold">{file.name}</p>
            <p className="text-sm text-neutral-2">{formatBytes(file.size)} · saved to your downloads</p>
          </div>
          <div className="divide-y divide-line rounded-2xl bg-surface-2 px-4">
            <KeyValue label="Usage logged in">
              <TxLink hash={access.txHash} />
            </KeyValue>
            <KeyValue label="Evidence hash">
              <span className="font-mono">{shortHash(access.evidenceHash)}</span>
            </KeyValue>
            <KeyValue label="Request id">
              <span className="font-mono text-xs">{access.requestId}</span>
            </KeyValue>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => downloadBlob(file, file.name)}>
              <Download className="size-4" /> Save again
            </Button>
            <Button className="flex-1" onClick={close}>
              Done
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
