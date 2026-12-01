"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Database,
  FilePlus2,
  KeyRound,
  Power,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode } from "react";
import { useBalance, useConnection, useDisconnect, useEnsName, useSwitchChain } from "wagmi";
import { Button, IconButton } from "@/components/ui/button";
import { CopyButton, Skeleton } from "@/components/ui/primitives";
import { env, explorerUrl } from "@/config/env";
import { type LocalActivityKind, useLocalActivity } from "@/lib/activity";
import { formatBalance, shortAddress } from "@/lib/format";
import { RelativeTime } from "@/components/ui/relative-time";
import { useSession } from "@/providers/session";
import { useWalletDrawer } from "@/providers/wallet-drawer";
import { AddressAvatar } from "../address-avatar";
import { DrawerHeader } from "./drawer-header";

const ACTIVITY_ICONS: Record<LocalActivityKind, ReactNode> = {
  register: <FilePlus2 className="size-4" />,
  update: <RefreshCw className="size-4" />,
  delete: <Trash2 className="size-4" />,
  grant: <ShieldCheck className="size-4" />,
  revoke: <ShieldOff className="size-4" />,
  access: <KeyRound className="size-4" />,
};

const hasEns = Boolean(env.chain.contracts && "ensUniversalResolver" in env.chain.contracts);

export function AccountView({ onSettings }: { onSettings: () => void }) {
  const { address, chainId, connector } = useConnection();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();
  const { close } = useWalletDrawer();
  const { status, session, error, signIn, signOut } = useSession();
  const activity = useLocalActivity(address);

  const ensName = useEnsName({ address, chainId: env.chain.id, query: { enabled: hasEns } });
  const balance = useBalance({ address, chainId: env.chain.id });

  if (!address) return null;

  const wrongNetwork = chainId !== env.chain.id;
  const addressUrl = explorerUrl(`/address/${address}`);

  return (
    <>
      <DrawerHeader
        title={
          <div className="flex items-center gap-2 text-sm font-medium text-neutral-2">
            <span className="size-2 rounded-full bg-success" />
            {connector?.name ?? "Wallet"}
          </div>
        }
        right={
          <div className="flex items-center">
            <IconButton onClick={onSettings} aria-label="Settings">
              <Settings className="size-5" />
            </IconButton>
            <IconButton
              onClick={() => {
                signOut();
                disconnect.mutate();
              }}
              aria-label="Disconnect"
            >
              <Power className="size-5" />
            </IconButton>
          </div>
        }
      />

      <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-4 pb-4">
        {/* Identity + balance */}
        <div className="space-y-4 px-1">
          <div className="flex items-center gap-3">
            <AddressAvatar address={address} size={48} />
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className="truncate text-lg font-semibold">
                  {ensName.data ?? shortAddress(address)}
                </p>
                <CopyButton value={address} label="Copy address" />
              </div>
              {ensName.data && <p className="text-sm text-neutral-2">{shortAddress(address)}</p>}
            </div>
          </div>

          <div>
            {balance.data ? (
              <p className="text-4xl font-semibold tracking-tight">
                {formatBalance(balance.data.value, balance.data.decimals)}{" "}
                <span className="text-neutral-2">{balance.data.symbol}</span>
              </p>
            ) : (
              <Skeleton className="h-10 w-40" />
            )}
            <p className="mt-1 text-sm text-neutral-2">
              on {env.chain.name} · actions are gasless, the relayer pays
            </p>
          </div>
        </div>

        {wrongNetwork && (
          <div className="flex items-start gap-3 rounded-2xl bg-warning-2 p-4">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" />
            <div className="flex-1 space-y-3">
              <p className="text-sm">
                Your wallet is on another network. Signatures for Consent Ledger must be made on{" "}
                <b>{env.chain.name}</b>.
              </p>
              <Button
                size="sm"
                variant="secondary"
                loading={switchChain.isPending}
                onClick={() => switchChain.mutate({ chainId: env.chain.id })}
              >
                Switch to {env.chain.name}
              </Button>
            </div>
          </div>
        )}

        {/* SIWE session */}
        {status === "authenticated" && session ? (
          <div className="flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3">
            <ShieldCheck className="size-5 text-success" />
            <div className="flex-1 text-sm">
              <p className="font-medium">Signed in</p>
              <p className="text-xs text-neutral-2">Session ends <RelativeTime value={session.expiresAt} /></p>
            </div>
            <Button size="sm" variant="ghost" onClick={signOut}>
              Sign out
            </Button>
          </div>
        ) : (
          <div className="space-y-3 rounded-2xl bg-accent-2 p-4">
            <div className="space-y-1">
              <p className="font-semibold text-accent-1">Verify your wallet</p>
              <p className="text-sm text-neutral-2">
                Sign a message to manage your datasets and request keys. It&apos;s free and sends
                no transaction.
              </p>
            </div>
            {error && <p className="text-xs text-critical">{error}</p>}
            <Button
              className="w-full"
              loading={status === "signing"}
              onClick={() => signIn().catch(() => undefined)}
            >
              {status === "signing" ? "Check your wallet" : "Sign in"}
            </Button>
          </div>
        )}

        {/* Shortcuts */}
        <div className="grid grid-cols-3 gap-2">
          <Shortcut href="/datasets" icon={<Database className="size-5" />} label="Your data" onNavigate={close} />
          <Shortcut href="/access" icon={<KeyRound className="size-5" />} label="Access" onNavigate={close} />
          <Shortcut href="/company" icon={<Building2 className="size-5" />} label="Company" onNavigate={close} />
        </div>

        {/* Local activity */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <p className="text-sm font-semibold">Activity</p>
            {addressUrl && (
              <a
                href={addressUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-0.5 text-xs text-neutral-2 hover:text-neutral-1"
              >
                Explorer <ArrowUpRight className="size-3" />
              </a>
            )}
          </div>

          {activity.length === 0 ? (
            <p className="rounded-2xl bg-surface-2 px-4 py-6 text-center text-sm text-neutral-3">
              Your actions will show up here
            </p>
          ) : (
            <ul className="space-y-1">
              {activity.slice(0, 12).map((entry) => {
                const txUrl = entry.txHash ? explorerUrl(`/tx/${entry.txHash}`) : undefined;
                const body = (
                  <>
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-3 text-neutral-2">
                      {ACTIVITY_ICONS[entry.kind]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{entry.title}</span>
                      {entry.description && (
                        <span className="block truncate text-xs text-neutral-2">
                          {entry.description}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-neutral-3">
                      <RelativeTime value={entry.createdAt} />
                    </span>
                  </>
                );
                const className =
                  "flex items-center gap-3 rounded-2xl px-2 py-2 transition-colors hover:bg-surface-2";

                return (
                  <li key={entry.id}>
                    {entry.href ? (
                      <Link href={entry.href} onClick={close} className={className}>
                        {body}
                      </Link>
                    ) : txUrl ? (
                      <a href={txUrl} target="_blank" rel="noreferrer" className={className}>
                        {body}
                      </a>
                    ) : (
                      <div className={className}>{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

function Shortcut({
  href,
  icon,
  label,
  onNavigate,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className="flex flex-col items-center gap-1.5 rounded-2xl bg-surface-2 px-2 py-3 text-xs font-medium text-neutral-2 transition-colors hover:bg-surface-3 hover:text-neutral-1"
    >
      <span className="text-accent-1">{icon}</span>
      {label}
    </Link>
  );
}
