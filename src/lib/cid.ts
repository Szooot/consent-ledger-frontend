import { CID } from "multiformats/cid";
import * as Digest from "multiformats/hashes/digest";
import { bytesToHex, type Hex, hexToBytes } from "viem";

const SHA2_256 = 0x12;
const DAG_PB = 0x70;
const RAW = 0x55;

/** Vercel rejects serverless request bodies over 4.5 MB; keep a margin for multipart overhead. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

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
