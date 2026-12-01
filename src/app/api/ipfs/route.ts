import { connection, NextResponse } from "next/server";

/**
 * Uploads encrypted datasets to a Kubo-compatible IPFS RPC API, so the API
 * address and credentials stay on the server. The file is already encrypted in
 * the browser; this route never sees plaintext or keys.
 */
const MAX_UPLOAD_BYTES = 60 * 1024 * 1024;

function config() {
  const url = process.env.IPFS_API_URL?.trim();
  return url ? { url: url.replace(/\/$/, ""), auth: process.env.IPFS_API_AUTH?.trim() } : null;
}

export async function GET() {
  await connection();
  return NextResponse.json({ enabled: config() !== null });
}

export async function POST(request: Request) {
  const ipfs = config();
  if (!ipfs) {
    return NextResponse.json({ message: "IPFS upload isn't configured" }, { status: 501 });
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ message: "File is too large" }, { status: 413 });
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof Blob)) {
    return NextResponse.json({ message: "Missing file" }, { status: 400 });
  }

  const upstream = new FormData();
  upstream.append("file", file, "dataset.enc");

  // CIDv1 with dag-pb leaves, so the root is always a sha2-256 dag-pb CID.
  const url = `${ipfs.url}/api/v0/add?cid-version=1&raw-leaves=false&pin=true&quieter=true`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      body: upstream,
      headers: ipfs.auth ? { Authorization: ipfs.auth } : undefined,
    });
  } catch {
    return NextResponse.json({ message: "IPFS node is unreachable" }, { status: 502 });
  }

  const text = await response.text();
  if (!response.ok) {
    return NextResponse.json(
      { message: `IPFS node rejected the upload: ${text.slice(0, 200)}` },
      { status: 502 },
    );
  }

  // The response is NDJSON; the last line describes the root.
  const lines = text.trim().split("\n");
  const last = JSON.parse(lines[lines.length - 1]) as { Hash?: string };
  if (!last.Hash) {
    return NextResponse.json({ message: "IPFS node returned no CID" }, { status: 502 });
  }

  return NextResponse.json({ cid: last.Hash });
}
