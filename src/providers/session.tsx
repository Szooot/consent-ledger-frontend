"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { type Address, isAddressEqual } from "viem";
import { createSiweMessage } from "viem/siwe";
import { useConnection, useSignMessage } from "wagmi";
import { env } from "@/config/env";
import { api, ApiError } from "@/lib/api";
import { useNow } from "@/hooks/use-now";
import { createLocalStore } from "@/lib/local-store";

/**
 * Sign-In with Ethereum against the backend (`GET /auth/nonce`,
 * `POST /auth/login`). The JWT is kept per address, so switching accounts in
 * the wallet doesn't throw away a still-valid session of another one.
 */
interface StoredSession {
  address: Address;
  token: string;
  expiresAt: number;
}

export type SessionStatus = "disconnected" | "unauthenticated" | "signing" | "authenticated";

interface SessionContextValue {
  status: SessionStatus;
  session: StoredSession | null;
  error: string | null;
  signIn: () => Promise<StoredSession>;
  signOut: () => void;
  /** Returns a valid token, asking the wallet to sign in first if needed. */
  ensureToken: () => Promise<string>;
  /** Call when the API answered 401, so the UI asks to sign in again. */
  invalidate: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

const sessionsStore = createLocalStore<Record<string, StoredSession>>(
  "consent-ledger.sessions",
  {},
);

/** Renew a bit before the backend rejects the token. */
const EXPIRY_MARGIN_MS = 60_000;

const STATEMENT =
  "Sign in to Consent Ledger. This only proves you own this wallet: it doesn't send a transaction or cost any gas.";

function isValid(session: StoredSession | undefined, now: number): session is StoredSession {
  return session !== undefined && session.expiresAt - EXPIRY_MARGIN_MS > now;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const { address, isConnected } = useConnection();
  const { mutateAsync: signMessage } = useSignMessage();
  const sessions = sessionsStore.useValue();
  const [signing, setSigning] = useState(false);
  // Errors belong to the address that caused them, so switching accounts clears them.
  const [failure, setFailure] = useState<{ address: string; message: string } | null>(null);
  const now = useNow();
  const pending = useRef<Promise<StoredSession> | null>(null);

  const stored = address ? sessions[address.toLowerCase()] : undefined;
  const session = isValid(stored, now) ? stored : null;

  const error = failure && address && failure.address === address ? failure.message : null;

  const signIn = useCallback(async () => {
    if (!address) {
      throw new Error("Connect a wallet first");
    }
    if (pending.current) return pending.current;

    const run = (async () => {
      setSigning(true);
      setFailure(null);
      try {
        const { nonce } = await api.auth.nonce();
        const message = createSiweMessage({
          address,
          chainId: env.chain.id,
          domain: window.location.host,
          uri: window.location.origin,
          nonce,
          version: "1",
          statement: STATEMENT,
          issuedAt: new Date(),
        });
        const signature = await signMessage({ message, account: address });
        const result = await api.auth.login(message, signature);

        if (!isAddressEqual(result.address, address)) {
          throw new Error("The backend signed in a different address");
        }

        const next: StoredSession = {
          address,
          token: result.accessToken,
          expiresAt: Date.now() + result.expiresIn * 1000,
        };
        sessionsStore.update((all) => ({ ...all, [address.toLowerCase()]: next }));
        return next;
      } catch (cause) {
        const message = describeSignInError(cause);
        setFailure({ address, message });
        throw new Error(message, { cause });
      } finally {
        setSigning(false);
        pending.current = null;
      }
    })();

    pending.current = run;
    return run;
  }, [address, signMessage]);

  const signOut = useCallback(() => {
    if (!address) return;
    sessionsStore.update((all) => {
      const next = { ...all };
      delete next[address.toLowerCase()];
      return next;
    });
  }, [address]);

  const ensureToken = useCallback(async () => {
    if (session) return session.token;
    return (await signIn()).token;
  }, [session, signIn]);

  const status: SessionStatus = !isConnected
    ? "disconnected"
    : signing
      ? "signing"
      : session
        ? "authenticated"
        : "unauthenticated";

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      session,
      error,
      signIn,
      signOut,
      ensureToken,
      invalidate: signOut,
    }),
    [status, session, error, signIn, signOut, ensureToken],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside <SessionProvider>");
  return context;
}

function describeSignInError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  if (/user rejected|user denied|rejected the request/i.test(message)) {
    return "You rejected the signature request.";
  }
  if (error instanceof ApiError && error.status === 401) {
    return `Sign-in was rejected: ${error.message}. Check that the backend AUTH_DOMAIN is "${window.location.host}" and it runs on chain ${env.chain.id}.`;
  }
  if (error instanceof ApiError) return error.message;
  return message.split("\n")[0];
}
