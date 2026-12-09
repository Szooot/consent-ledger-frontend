# Consent Ledger — frontend

Web app for [Consent Ledger](https://github.com/Szooot/consent-ledger): data owners register encrypted datasets and grant or revoke consents for AI training, companies request keys under a valid consent, and anyone can audit the ledger.

Built with Next.js 16 (App Router, Cache Components), viem and wagmi, and Tailwind CSS 4. It talks to [consent-ledger-backend](https://github.com/Szooot/consent-ledger-backend) (relayer, SIWE sign-in, key service, companies, read API) and reads the contracts directly for live state.

## Getting started

```bash
cp .env.example .env.local   # adjust if needed
npm install
npm run dev                  # http://localhost:3001
```

The backend must run with `AUTH_DOMAIN="localhost:3001"` (the host the frontend is served from), otherwise SIWE sign-in is rejected. See [SIWE domain](#siwe-domain).

| Script | |
|---|---|
| `npm run dev` | Development server on port 3001 |
| `npm run build` / `npm start` | Production build / server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript (run `npx next typegen` first on a fresh checkout) |

## Configuration

See [`.env.example`](.env.example). `NEXT_PUBLIC_*` values are inlined at build time, so they must be set where `next build` runs; changing them later needs a rebuild.

`next build` fails when a required variable is missing or a URL isn't `https://` (`http://localhost` is allowed for local production builds). In `next dev` the URLs fall back to local defaults.

| Variable | Required | |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | yes | Backend URL, e.g. `https://api.example.com` |
| `NEXT_PUBLIC_APP_URL` | yes | Public URL of this app, e.g. `https://consent-ledger.vercel.app`; used as WalletConnect metadata during SSR |
| `NEXT_PUBLIC_IPFS_GATEWAY_URL` | yes | Gateway used to download encrypted datasets, e.g. `https://<subdomain>.mypinata.cloud` |
| `NEXT_PUBLIC_DATASET_REGISTRY_ADDRESS`, `NEXT_PUBLIC_CONSENT_MANAGER_ADDRESS`, `NEXT_PUBLIC_USAGE_LOG_ADDRESS` | yes | Contract addresses |
| `NEXT_PUBLIC_CHAIN_ID` | no | Defaults to Sepolia (`11155111`) |
| `NEXT_PUBLIC_RPC_URL` | no | RPC for reads; defaults to the chain's public RPC |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | no | Enables WalletConnect (QR code in the wallet drawer) |
| `PINATA_JWT` | no | Server-side only. Pinata JWT with `files:write`, used by `/api/ipfs` to pin encrypted files. Without it the user downloads the encrypted file, pins it and pastes its CID. |

### IPFS upload (Pinata)

`POST /api/ipfs` forwards the already encrypted file to Pinata (`POST https://uploads.pinata.cloud/v3/files`, `network=public`, `cid_version=v1`) and returns its CID. The JWT never reaches the browser. Pinata's v1 profile uses sha2-256 with raw leaves, so a small file gets a raw CID (`bafkrei…`) and a larger one a dag-pb root (`bafybei…`); both reduce to the 32-byte digest stored on-chain, and downloads try both CIDs rebuilt from it.

Uploads are capped at 4 MB, under Vercel's 4.5 MB request body limit for functions. Bigger files go through the manual flow: download the encrypted file, pin it anywhere and paste the CID. Keep demo files small (a few hundred KB CSV is plenty).

A Pinata dedicated gateway serves only files pinned to your account unless you add gateway access controls. That covers datasets uploaded through this app; for CIDs pinned elsewhere, point `NEXT_PUBLIC_IPFS_GATEWAY_URL` at a public gateway instead.

### SIWE domain

The SIWE message uses `window.location.host` as its domain, and the backend rejects a login whose domain differs from its `AUTH_DOMAIN`. In production `AUTH_DOMAIN` must be exactly the host serving this app, without scheme or path, e.g. `consent-ledger.vercel.app`. Vercel preview deployments have their own hosts, so sign-in works only on the deployment whose host matches.

## Deploying to Vercel

1. Import the repository in Vercel. The framework preset (Next.js) is detected; the build command is `npm run build`, no output directory override.
2. In **Settings → Environment Variables** set every required variable from [Configuration](#configuration) for the Production (and Preview, if used) environment, plus `PINATA_JWT`. `NEXT_PUBLIC_*` values are read at build time, so redeploy after changing them.
3. `NEXT_PUBLIC_API_URL` must be `https://`: the page is served over HTTPS and browsers block mixed-content requests to an `http://` backend.
4. Backend settings:
   - `AUTH_DOMAIN` = the Vercel host (see [SIWE domain](#siwe-domain)).
   - CORS: the backend calls `app.enableCors()` with default options, which allows any origin. The app sends `Authorization: Bearer` headers and no cookies, so no credentials mode is needed. If you restrict origins, allow the Vercel URL.
5. `/api/ipfs` runs as a Node.js serverless function. Request bodies over 4.5 MB are rejected by Vercel before reaching it, hence the 4 MB cap.

After deploying, run the demo flow once: register a small CSV, grant consent to the company wallet, then request access from `/access` and check the decrypted file.

### Indexing delay

The backend indexes finalized blocks only, ~15 minutes after a transaction. After a successful relay, the app keeps the action in this browser and shows it as **Pending indexing** (with the transaction hash and an Etherscan link) on the dashboard, the dataset page and the consent page, until the indexer passes its block.

### Nonces

Both contracts use one sequential nonce per owner, read client-side before signing. The app allows one signed action per owner and contract at a time and remembers the last nonce it used, so a quick second signature can't reuse it. A stale nonce makes the contract recover a different signer, so the relayer answers `InvalidSigner`; the app then shows a "sign again" message and resyncs the nonce from the chain.

## Wallet sign-in

The wallet UX follows app.uniswap.org: a **Connect** button opens a drawer docked on the right (a bottom sheet on mobile) listing detected EIP-6963 wallets, Coinbase Wallet and WalletConnect (with its QR code rendered in the drawer). Once connected, the same drawer shows the account: avatar, balance, network switch, settings (theme) and the activity of this browser.

Connecting is enough to browse. Actions that need the backend to know who you are (storing a dataset key, requesting a key, editing a company profile) first ask for a **Sign-In with Ethereum** message (`GET /auth/nonce` → `POST /auth/login`); the JWT is kept per address in `localStorage`.

> The contracts verify signatures with `ECDSA.recover`, so only EOA wallets work; smart-contract wallets can't sign for them.

## How the flows work

**Owner** (`/datasets`)

1. **Register**: the file is encrypted in the browser with a fresh AES-256-GCM key, uploaded to IPFS, then the owner signs `RegisterDataset` (EIP-712) and the backend relayer submits `registerDatasetBySig`, paying the gas. Finally the key goes to the key service (`POST /keys`).
2. **Grant / revoke**: sign `GrantConsent` (recipient picked from verified companies, purpose text, expiry) or `RevokeConsent`; the relayer submits it. The purpose text is stored by the backend; on-chain there is only `keccak256(text)`. When the backend has no text (e.g. mock consents created directly on-chain), the app looks the hash up in `src/lib/purposes.ts` and otherwise shows the shortened hash, with the full hash in the tooltip.
3. **Replace file / delete**: `UpdateDataset` (new key) / `DeleteDataset` (the key service destroys the key).

**Company** (`/access`, `/company`)

- Create a profile and verify it with a DNS TXT record, so owners find you.
- **Access data**: `POST /access` makes the key service check `hasValidConsent` on-chain and log the access in `UsageLog` before returning the key; the app downloads the ciphertext from IPFS and decrypts it locally.

**Explore** (`/explore`, `/datasets/[id]`, `/consents/[id]`, `/address/[address]`)

Public views of datasets, consents, data usage and activity. Lists come from the backend's read API (`/datasets`, `/consents`, `/usages`, `/status/indexer`), which serves the indexer tables: finalized blocks only, so new actions appear after ~15 minutes. Detail pages also read the contracts live, e.g. `hasValidConsent` on a consent page.

The API has no activity or totals endpoint, so the app builds them (`src/lib/ledger-activity.ts`, `useStats`): exact events come from the dataset and consent `history` and from usages; in lists, grants and revocations are derived from the consents' timestamps (no transaction link, and a renewed consent shows only its latest grant). Landing and explorer totals are the `total` of one-item pages.

### Encrypted file format

```
"CLED" | 0x01 | IV (12 bytes) | AES-256-GCM( uint32 metaLength | meta JSON {name,type,size} | file bytes )
```

The CID's SHA-256 digest is what goes on-chain. Downloads try both dag-pb and raw CIDv1 rebuilt from that digest, so files pinned as `ipfs add --cid-version=1` work with or without raw leaves.

## Project layout

```
src/
  app/                    routes (pages are thin; views live in components/views)
    api/ipfs/route.ts     server-side upload proxy to a Kubo RPC API
  components/
    wallet/               connect button, wallet drawer and its views
    ledger/               domain components and action modals
    views/                page views
    ui/                   design system primitives
  config/                 env, wagmi config, contracts
  hooks/                  data (React Query), owner actions, step runner, clock
  lib/                    API client, EIP-712 types, crypto, IPFS, formatting
  providers/              SIWE session, wallet drawer state, app providers
```
