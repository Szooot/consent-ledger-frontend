"use client";

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";

export type DrawerView = "connect" | "pending" | "walletconnect" | "account" | "settings";

interface WalletDrawerContextValue {
  isOpen: boolean;
  view: DrawerView | null;
  open: (view?: DrawerView) => void;
  close: () => void;
  setView: (view: DrawerView) => void;
}

const WalletDrawerContext = createContext<WalletDrawerContextValue | null>(null);

export function WalletDrawerProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<DrawerView | null>(null);

  const open = useCallback((next?: DrawerView) => {
    setView(next ?? null);
    setIsOpen(true);
  }, []);
  const close = useCallback(() => setIsOpen(false), []);

  const value = useMemo(
    () => ({ isOpen, view, open, close, setView }),
    [isOpen, view, open, close],
  );

  return <WalletDrawerContext.Provider value={value}>{children}</WalletDrawerContext.Provider>;
}

export function useWalletDrawer() {
  const context = useContext(WalletDrawerContext);
  if (!context) throw new Error("useWalletDrawer must be used inside <WalletDrawerProvider>");
  return context;
}
