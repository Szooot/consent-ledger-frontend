import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

const REQUIRED_PUBLIC_ENV = [
  "NEXT_PUBLIC_API_URL",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_IPFS_GATEWAY_URL",
  "NEXT_PUBLIC_DATASET_REGISTRY_ADDRESS",
  "NEXT_PUBLIC_CONSENT_MANAGER_ADDRESS",
  "NEXT_PUBLIC_USAGE_LOG_ADDRESS",
] as const;

const HTTPS_PUBLIC_ENV = ["NEXT_PUBLIC_API_URL", "NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_IPFS_GATEWAY_URL"] as const;

function isLocalHttp(value: string) {
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === "http:" && ["localhost", "127.0.0.1"].includes(hostname);
  } catch {
    return false;
  }
}

function assertBuildEnv() {
  const problems: string[] = [];

  for (const name of REQUIRED_PUBLIC_ENV) {
    if (!process.env[name]?.trim()) problems.push(`${name} is missing`);
  }
  for (const name of HTTPS_PUBLIC_ENV) {
    const value = process.env[name]?.trim();
    if (value && !value.startsWith("https://") && !isLocalHttp(value)) {
      problems.push(`${name} must be an https:// URL, got "${value}"`);
    }
  }

  if (problems.length) {
    throw new Error(
      `Invalid build environment. NEXT_PUBLIC_* values are inlined at build time, so they must be set before \`next build\`:\n  - ${problems.join("\n  - ")}`,
    );
  }

  if (!process.env.PINATA_JWT?.trim()) {
    console.warn("PINATA_JWT is not set: IPFS upload is disabled and owners have to paste a CID.");
  }
}

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD) assertBuildEnv();

  return {
    cacheComponents: true,
    partialPrefetching: true,
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  };
}
