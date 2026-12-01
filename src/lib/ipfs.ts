import { CID } from "multiformats/cid";
import * as Digest from "multiformats/hashes/digest";
import { bytesToHex, type Hex, hexToBytes } from "viem";
import { env } from "@/config/env";

const SHA2_256 = 0x12;
const DAG_PB = 0x70;
const RAW = 0x55;

/**
 * The contracts store only the SHA-256 digest of a CID. Any CIDv0/CIDv1 with a
 * sha2-256 multihash and a dag-pb or raw codec is accepted; when downloading,
 * both codecs are tried with the stored digest.
 */
export function cidToDigest(value: string): Hex {
  let cid: CID;
  try {
    cid = CID.parse(value.trim());
  } catch {
    throw new Error("That doesn't look like an IPFS CID");
  }

  if (cid.multihash.code !== SHA2_256 || cid.multihash.digest.length !== 32) {
    throw new Error("Only sha2-256 CIDs are supported");
  }
  if (cid.code !== DAG_PB && cid.code !== RAW) {
    throw new Error("Only dag-pb and raw CIDs are supported");
  }

  return bytesToHex(cid.multihash.digest);
}

export function digestToCids(digest: Hex): string[] {
  const multihash = Digest.create(SHA2_256, hexToBytes(digest));
  return [CID.createV1(DAG_PB, multihash).toString(), CID.createV1(RAW, multihash).toString()];
}

export function gatewayUrl(cid: string) {
  return `${env.ipfsGatewayUrl}/ipfs/${cid}`;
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
  const form = new FormData();
  form.append("file", blob, filename);

  const response = await fetch("/api/ipfs", { method: "POST", body: form });
  const body = (await response.json().catch(() => ({}))) as { cid?: string; message?: string };

  if (!response.ok || !body.cid) {
    throw new Error(body.message ?? `IPFS upload failed (${response.status})`);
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
