"use client";

import { ChevronsRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { type Connector, useConnect, useConnection } from "wagmi";
import { useIsClient } from "@/hooks/use-is-client";
import { useMediaQuery } from "@/hooks/use-media-query";
import { type DrawerView, useWalletDrawer } from "@/providers/wallet-drawer";
import { AccountView } from "./views/account-view";
import { ConnectView } from "./views/connect-view";
import { PendingView } from "./views/pending-view";
import { SettingsView } from "./views/settings-view";
import { WalletConnectView } from "./views/walletconnect-view";

/**
 * Side drawer modelled on app.uniswap.org: a floating panel on the right on
 * desktop and a bottom sheet on mobile. It hosts the whole wallet flow:
 * picking a wallet, WalletConnect QR, the account view and settings.
 */
export function WalletDrawer() {
  const isClient = useIsClient();
  const { isOpen, close, view, setView } = useWalletDrawer();
  const { isConnected, status } = useConnection();
  const connect = useConnect();
  const isDesktop = useMediaQuery("(min-width: 640px)");

  const [pendingConnector, setPendingConnector] = useState<Connector | null>(null);
  const [wcUri, setWcUri] = useState<string | null>(null);

  // Default view follows the connection state unless a specific one was requested.
  const currentView: DrawerView = view ?? (isConnected ? "account" : "connect");

  // Jump to the account view once a connection succeeds.
  useEffect(() => {
    if (isConnected && (currentView === "pending" || currentView === "walletconnect")) {
      setView("account");
    }
    if (!isConnected && status === "disconnected" && currentView === "account") {
      setView("connect");
    }
  }, [isConnected, status, currentView, setView]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, close]);

  async function connectWith(connector: Connector) {
    setPendingConnector(connector);
    connect.reset();

    if (connector.id === "walletConnect") {
      setWcUri(null);
      setView("walletconnect");
      const onMessage = ({ type, data }: { type: string; data?: unknown }) => {
        if (type === "display_uri" && typeof data === "string") setWcUri(data);
      };
      connector.emitter.on("message", onMessage);
      try {
        await connect.mutateAsync({ connector });
      } catch {
        // Shown in the view from connect.error.
      } finally {
        connector.emitter.off("message", onMessage);
      }
      return;
    }

    setView("pending");
    try {
      await connect.mutateAsync({ connector });
    } catch {
      // Shown in the pending view from connect.error.
    }
  }

  if (!isClient) return null;

  const content = (() => {
    switch (currentView) {
      case "connect":
        return <ConnectView onSelect={connectWith} onSettings={() => setView("settings")} />;
      case "pending":
        return pendingConnector ? (
          <PendingView
            connector={pendingConnector}
            error={connect.error}
            onRetry={() => connectWith(pendingConnector)}
            onBack={() => {
              connect.reset();
              setView("connect");
            }}
          />
        ) : null;
      case "walletconnect":
        return (
          <WalletConnectView
            uri={wcUri}
            error={connect.error}
            onRetry={() => pendingConnector && connectWith(pendingConnector)}
            onBack={() => {
              connect.reset();
              setView("connect");
            }}
          />
        );
      case "account":
        return <AccountView onSettings={() => setView("settings")} />;
      case "settings":
        return <SettingsView onBack={() => setView(isConnected ? "account" : "connect")} />;
    }
  })();

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-40">
          <motion.div
            className="absolute inset-0 bg-backdrop sm:bg-transparent"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Wallet"
            className="group absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[24px] border border-line bg-surface-1 shadow-drawer sm:inset-x-auto sm:top-2 sm:right-2 sm:bottom-2 sm:max-h-none sm:w-[368px] sm:rounded-[20px]"
            initial={isDesktop ? { x: 400 } : { y: "100%" }}
            animate={isDesktop ? { x: 0 } : { y: 0 }}
            exit={isDesktop ? { x: 400 } : { y: "100%" }}
            transition={{ type: "spring", damping: 34, stiffness: 340 }}
          >
            {/* Close handle on the drawer's left edge, revealed on hover (desktop) */}
            <button
              type="button"
              onClick={close}
              aria-label="Close wallet drawer"
              className="absolute top-0 -left-14 hidden h-full w-14 items-start justify-center pt-5 sm:flex"
            >
              <span className="flex size-10 items-center justify-center rounded-full text-neutral-2 opacity-0 transition-all group-hover:opacity-100 hover:bg-surface-3 hover:text-neutral-1">
                <ChevronsRight className="size-6" />
              </span>
            </button>

            {/* Grab handle (mobile) */}
            <div className="flex justify-center pt-2 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-line-strong" />
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentView}
                className="flex min-h-0 flex-1 flex-col"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.16 }}
              >
                {content}
              </motion.div>
            </AnimatePresence>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
