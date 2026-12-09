import { connection, NextResponse } from "next/server";
import { cidToDigest, MAX_UPLOAD_BYTES } from "@/lib/cid";

/**
 * Pins encrypted datasets on IPFS through Pinata, so the JWT stays on the
 * server. The file is already encrypted in the browser; this route never sees
 * plaintext or keys.
 *
 * Vercel caps serverless request bodies at 4.5 MB, hence MAX_UPLOAD_BYTES.
 */
const PINATA_UPLOAD_URL = "https://uploads.pinata.cloud/v3/files";

function pinataJwt() {
  const jwt = process.env.PINATA_JWT?.trim();
  return jwt ? jwt : null;
}

export async function GET() {
  await connection();
  return NextResponse.json({ enabled: pinataJwt() !== null, maxBytes: MAX_UPLOAD_BYTES });
}

export async function POST(request: Request) {
  const jwt = pinataJwt();
  if (!jwt) {
    return NextResponse.json({ message: "IPFS upload isn't configured" }, { status: 501 });
  }

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) {
    return NextResponse.json({ message: tooLarge() }, { status: 413 });
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return NextResponse.json({ message: "Expected a multipart upload" }, { status: 400 });
  }
  if (!(file instanceof Blob)) {
    return NextResponse.json({ message: "Missing file" }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ message: tooLarge() }, { status: 413 });
  }

  const upstream = new FormData();
  upstream.append("file", file, "dataset.enc");
  upstream.append("network", "public");
  upstream.append("name", `consent-ledger-${Date.now()}.enc`);
  upstream.append("cid_version", "v1");

  let response: Response;
  try {
    response = await fetch(PINATA_UPLOAD_URL, {
      method: "POST",
      body: upstream,
      headers: { Authorization: `Bearer ${jwt}` },
    });
  } catch {
    return NextResponse.json({ message: "Pinata is unreachable" }, { status: 502 });
  }

  const text = await response.text();
  if (!response.ok) {
    const reason =
      response.status === 401 || response.status === 403
        ? "Pinata rejected the JWT (check PINATA_JWT and its files:write scope)"
        : `Pinata rejected the upload (${response.status}): ${text.slice(0, 200)}`;
    return NextResponse.json({ message: reason }, { status: 502 });
  }

  let cid: string | undefined;
  try {
    cid = (JSON.parse(text) as { data?: { cid?: string } }).data?.cid;
  } catch {
    cid = undefined;
  }
  if (!cid) {
    return NextResponse.json({ message: "Pinata returned no CID" }, { status: 502 });
  }

  try {
    cidToDigest(cid);
  } catch (error) {
    return NextResponse.json(
      { message: `Pinata returned an unsupported CID ${cid}: ${(error as Error).message}` },
      { status: 502 },
    );
  }

  return NextResponse.json({ cid });
}

function tooLarge() {
  return `File is too large. The upload limit is ${MAX_UPLOAD_BYTES / 1024 / 1024} MB; pin larger files yourself and paste the CID.`;
}
