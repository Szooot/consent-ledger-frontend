"use client";

import { ArrowUpRight, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { SegmentedControl } from "@/components/ui/primitives";
import { env, explorerUrl } from "@/config/env";
import { shortAddress } from "@/lib/format";
import { DrawerHeader } from "./drawer-header";

export function SettingsView({ onBack }: { onBack: () => void }) {
  const { theme, setTheme } = useTheme();

  const contracts = [
    ["DatasetRegistry", env.contracts.datasetRegistry],
    ["ConsentManager", env.contracts.consentManager],
    ["UsageLog", env.contracts.usageLog],
  ] as const;

  return (
    <>
      <DrawerHeader title="Settings" onBack={onBack} />
      <div className="scrollbar-thin flex-1 space-y-6 overflow-y-auto px-4 pb-6">
        <section className="space-y-3">
          <p className="px-1 text-sm font-semibold">Theme</p>
          <SegmentedControl
            className="w-full [&>button]:flex-1 [&>button]:justify-center"
            value={(theme as "system" | "light" | "dark") ?? "system"}
            onChange={setTheme}
            options={[
              { value: "system", label: <><Monitor className="size-4" /> Auto</> },
              { value: "light", label: <><Sun className="size-4" /> Light</> },
              { value: "dark", label: <><Moon className="size-4" /> Dark</> },
            ]}
          />
        </section>

        <section className="space-y-2">
          <p className="px-1 text-sm font-semibold">Network</p>
          <div className="divide-y divide-line rounded-2xl bg-surface-2 text-sm">
            <Row label="Chain">
              {env.chain.name} ({env.chain.id})
            </Row>
            <Row label="API">{env.apiUrl.replace(/^https?:\/\//, "")}</Row>
            <Row label="IPFS gateway">{env.ipfsGatewayUrl.replace(/^https?:\/\//, "")}</Row>
          </div>
        </section>

        <section className="space-y-2">
          <p className="px-1 text-sm font-semibold">Contracts</p>
          <div className="divide-y divide-line rounded-2xl bg-surface-2 text-sm">
            {contracts.map(([name, address]) => {
              const url = explorerUrl(`/address/${address}`);
              return (
                <Row key={name} label={name}>
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 font-mono hover:text-accent-1"
                    >
                      {shortAddress(address)} <ArrowUpRight className="size-3" />
                    </a>
                  ) : (
                    <span className="font-mono">{shortAddress(address)}</span>
                  )}
                </Row>
              );
            })}
          </div>
        </section>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="text-neutral-2">{label}</span>
      <span className="truncate font-medium">{children}</span>
    </div>
  );
}
