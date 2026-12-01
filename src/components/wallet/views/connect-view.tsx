"use client";

import { ChevronRight, ExternalLink, Settings } from "lucide-react";
import { type Connector, useConnectors } from "wagmi";
import { IconButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { ConnectorIcon } from "../connector-icon";
import { DrawerHeader } from "./drawer-header";

function hasInjectedProvider() {
  return typeof window !== "undefined" && Boolean((window as { ethereum?: unknown }).ethereum);
}

function WalletRow({
  connector,
  name,
  icon,
  tag,
  onClick,
  href,
}: {
  connector?: Connector;
  name: string;
  icon?: string;
  tag?: string;
  onClick?: () => void;
  href?: string;
}) {
  const content = (
    <>
      <ConnectorIcon id={connector?.id ?? (href ? "install-metamask" : "")} icon={icon} name={name} />
      <span className="flex-1 text-left font-semibold">{name}</span>
      {tag && <Badge tone="neutral">{tag}</Badge>}
      {href ? (
        <ExternalLink className="size-4 text-neutral-3" />
      ) : (
        <ChevronRight className="size-4 text-neutral-3 opacity-0 transition-opacity group-hover/row:opacity-100" />
      )}
    </>
  );

  const className =
    "group/row flex w-full items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-3";

  return href ? (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {content}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  );
}

export function ConnectView({
  onSelect,
  onSettings,
}: {
  onSelect: (connector: Connector) => void;
  onSettings: () => void;
}) {
  const connectors = useConnectors();

  // EIP-6963 wallets announce themselves with an rdns id and an icon.
  const detected = connectors.filter((c) => c.type === "injected" && c.id !== "injected");
  const generic = connectors.find((c) => c.id === "injected");
  const others = connectors.filter((c) => c.type !== "injected");
  const showGeneric = detected.length === 0 && generic && hasInjectedProvider();

  return (
    <>
      <DrawerHeader
        title="Connect a wallet"
        right={
          <IconButton onClick={onSettings} aria-label="Settings">
            <Settings className="size-5" />
          </IconButton>
        }
      />

      <div className="scrollbar-thin flex-1 overflow-y-auto px-4 pb-4">
        <div className="overflow-hidden rounded-[20px] border border-line bg-surface-2">
          <div className="divide-y divide-line">
            {detected.map((connector) => (
              <WalletRow
                key={connector.uid}
                connector={connector}
                name={connector.name}
                icon={connector.icon}
                tag="Detected"
                onClick={() => onSelect(connector)}
              />
            ))}

            {showGeneric && (
              <WalletRow
                connector={generic}
                name="Browser wallet"
                tag="Detected"
                onClick={() => onSelect(generic)}
              />
            )}

            {detected.length === 0 && !showGeneric && (
              <WalletRow name="Install MetaMask" href="https://metamask.io/download/" />
            )}

            {others.map((connector) => (
              <WalletRow
                key={connector.uid}
                connector={connector}
                name={connector.name}
                icon={connector.icon}
                onClick={() => onSelect(connector)}
              />
            ))}
          </div>
        </div>

        <p className="mt-4 px-1 text-xs leading-relaxed text-neutral-3">
          Use a regular wallet account (EOA). Consent Ledger contracts verify ECDSA signatures, so
          smart-contract wallets can&apos;t sign for them. Connecting never gives the app access to
          your funds or keys.
        </p>
      </div>
    </>
  );
}
