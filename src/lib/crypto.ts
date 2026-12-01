import { bytesToHex, type Hex, hexToBytes } from "viem";

/**
 * Encrypted dataset file format (everything is encrypted in the browser, the
 * plain file never leaves it):
 *
 *   "CLED" (4 bytes) | version 0x01 (1 byte) | IV (12 bytes) | AES-256-GCM ciphertext + tag
 *
 * The plaintext is `metaLength (uint32 BE) | meta (UTF-8 JSON) | file bytes`,
 * where meta is `{ name, type, size }` so the recipient gets the original file.
 * The 32-byte AES key is what the key service stores (`POST /keys`).
 */
const MAGIC = new TextEncoder().encode("CLED");
const VERSION = 1;
const IV_LENGTH = 12;
const HEADER_LENGTH = MAGIC.length + 1 + IV_LENGTH;

export const MAX_FILE_SIZE = 50 * 1024 * 1024;

export interface FileMeta {
  name: string;
  type: string;
  size: number;
}

export interface EncryptedFile {
  blob: Blob;
  key: Hex;
  meta: FileMeta;
}

export async function encryptFile(file: File): Promise<EncryptedFile> {
  const rawKey = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);

  const meta: FileMeta = {
    name: file.name,
    type: file.type || "application/octet-stream",
    size: file.size,
  };
  const metaBytes = new TextEncoder().encode(JSON.stringify(meta));
  const fileBytes = new Uint8Array(await file.arrayBuffer());

  const plaintext = new Uint8Array(4 + metaBytes.length + fileBytes.length);
  new DataView(plaintext.buffer).setUint32(0, metaBytes.length);
  plaintext.set(metaBytes, 4);
  plaintext.set(fileBytes, 4 + metaBytes.length);

  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext),
  );

  const header = new Uint8Array(HEADER_LENGTH);
  header.set(MAGIC, 0);
  header[MAGIC.length] = VERSION;
  header.set(iv, MAGIC.length + 1);

  return {
    blob: new Blob([header, ciphertext], { type: "application/octet-stream" }),
    key: bytesToHex(rawKey),
    meta,
  };
}

export async function decryptFile(data: ArrayBuffer, keyHex: Hex): Promise<File> {
  const bytes = new Uint8Array(data);
  const magic = bytes.slice(0, MAGIC.length);

  if (bytes.length <= HEADER_LENGTH || !magic.every((byte, i) => byte === MAGIC[i])) {
    throw new Error("This file isn't a Consent Ledger encrypted dataset");
  }
  if (bytes[MAGIC.length] !== VERSION) {
    throw new Error(`Unsupported encrypted file version ${bytes[MAGIC.length]}`);
  }

  const iv = bytes.slice(MAGIC.length + 1, HEADER_LENGTH);
  const key = await crypto.subtle.importKey("raw", new Uint8Array(hexToBytes(keyHex)), "AES-GCM", false, [
    "decrypt",
  ]);

  let plaintext: Uint8Array;
  try {
    plaintext = new Uint8Array(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, bytes.slice(HEADER_LENGTH)),
    );
  } catch {
    throw new Error("Decryption failed: the key doesn't match this file");
  }

  const metaLength = new DataView(plaintext.buffer).getUint32(0);
  const meta = JSON.parse(
    new TextDecoder().decode(plaintext.slice(4, 4 + metaLength)),
  ) as FileMeta;

  return new File([plaintext.slice(4 + metaLength)], meta.name, { type: meta.type });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
