import { type Hex } from "viem";
import { env } from "@/config/env";
import { digestToCids, MAX_UPLOAD_BYTES } from "./cid";

export { cidToDigest, digestToCids, MAX_UPLOAD_BYTES } from "./cid";

export function gatewayUrl(cid: string) {
  return `${env.ipfsGatewayUrl}/ipfs/${cid}`;
}

export async function resolveCid(digest: Hex): Promise<string | null> {
  for (const cid of digestToCids(digest)) {
    try {
      if ((await fetch(gatewayUrl(cid), { method: "HEAD" })).ok) return cid;
    } catch {}
  }
  return null;
}

export async function isUploadEnabled(): Promise<boolean> {
  try {
    const response = await fetch("/api/ipfs", { cache: "no-store" });
    if (!response.ok) return false;
    const body = (await response.json()) as { enabled: boolean };
    return body.enabled;
  } catch {
    return false;
  }
}

export async function uploadToIpfs(blob: Blob, filename: string): Promise<string> {
  if (blob.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `The encrypted file is ${(blob.size / 1024 / 1024).toFixed(1)} MB, over the ${MAX_UPLOAD_BYTES / 1024 / 1024} MB upload limit. Use a smaller file.`,
    );
  }

  const form = new FormData();
  form.append("file", blob, filename);

  const response = await fetch("/api/ipfs", { method: "POST", body: form });
  const body = (await response.json().catch(() => ({}))) as { cid?: string; message?: string };

  if (!response.ok || !body.cid) {
    throw new Error(
      body.message ??
        (response.status === 413
          ? "The file is too large for the upload endpoint."
          : `IPFS upload failed (${response.status})`),
    );
  }
  return body.cid;
}

export async function fetchFromIpfs(digest: Hex): Promise<ArrayBuffer> {
  let lastError: unknown;

  for (const cid of digestToCids(digest)) {
    try {
      const response = await fetch(gatewayUrl(cid));
      if (response.ok) {
        return await response.arrayBuffer();
      }
      lastError = new Error(`Gateway responded with ${response.status}`);
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(
    `Couldn't download the file from IPFS (${lastError instanceof Error ? lastError.message : "unknown error"}). Make sure it is pinned and reachable from ${env.ipfsGatewayUrl}.`,
  );
}
