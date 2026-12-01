# Consent Ledger — frontend

Web app for [Consent Ledger](https://github.com/Szooot/consent-ledger): data owners register encrypted datasets and grant or revoke consents for AI training, companies request keys under a valid consent, and anyone can audit the ledger.

Built with Next.js 16 (App Router, Cache Components), viem and wagmi, and Tailwind CSS 4. It talks to [consent-ledger-backend](https://github.com/Szooot/consent-ledger-backend) (relayer, SIWE sign-in, key service, companies, read API) and reads the contracts directly for live state.

## Getting started

```bash
cp .env.example .env.local   # adjust if needed
npm install
npm run dev                  # http://localhost:3001
```

The backend must run with `AUTH_DOMAIN="localhost:3001"` (the host the frontend is served from), otherwise SIWE sign-in is rejected.

| Script | |
|---|---|
| `npm run dev` | Development server on port 3001 |
| `npm run build` / `npm start` | Production build / server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript (run `npx next typegen` first on a fresh checkout) |

## Configuration

See [`.env.example`](.env.example). `NEXT_PUBLIC_*` values are inlined at build time.

| Variable | |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend URL |
| `NEXT_PUBLIC_CHAIN_ID`, `NEXT_PUBLIC_RPC_URL` | Chain of the contracts and RPC for reads |
| `NEXT_PUBLIC_*_ADDRESS` | `DatasetRegistry`, `ConsentManager`, `UsageLog` |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | Optional; enables WalletConnect (QR code in the wallet drawer) |
| `NEXT_PUBLIC_IPFS_GATEWAY_URL` | Gateway used to download encrypted datasets |
| `IPFS_API_URL`, `IPFS_API_AUTH` | Optional, server-side; Kubo RPC API used to upload encrypted files via `/api/ipfs`. Without it the user downloads the encrypted file, pins it and pastes its CID. |

## Wallet sign-in

The wallet UX follows app.uniswap.org: a **Connect** button opens a drawer docked on the right (a bottom sheet on mobile) listing detected EIP-6963 wallets, Coinbase Wallet and WalletConnect (with its QR code rendered in the drawer). Once connected, the same drawer shows the account: avatar, balance, network switch, settings (theme) and the activity of this browser.

Connecting is enough to browse. Actions that need the backend to know who you are (storing a dataset key, requesting a key, editing a company profile) first ask for a **Sign-In with Ethereum** message (`GET /auth/nonce` → `POST /auth/login`); the JWT is kept per address in `localStorage`.

> The contracts verify signatures with `ECDSA.recover`, so only EOA wallets work; smart-contract wallets can't sign for them.

## How the flows work

**Owner** (`/datasets`)

1. **Register**: the file is encrypted in the browser with a fresh AES-256-GCM key, uploaded to IPFS, then the owner signs `RegisterDataset` (EIP-712) and the backend relayer submits `registerDatasetBySig`, paying the gas. Finally the key goes to the key service (`POST /keys`).
2. **Grant / revoke**: sign `GrantConsent` (recipient picked from verified companies, purpose text, expiry) or `RevokeConsent`; the relayer submits it. The purpose text is stored by the backend; on-chain there is only `keccak256(text)`.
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
