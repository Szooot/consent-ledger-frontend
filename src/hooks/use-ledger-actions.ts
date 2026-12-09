"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { type Address, type Hex } from "viem";
import { useConfig, useConnection, useSignTypedData, useSwitchChain } from "wagmi";
import { readContract } from "wagmi/actions";
import { consentManager, datasetRegistry } from "@/config/contracts";
import { env } from "@/config/env";
import { addLocalActivity } from "@/lib/activity";
import { api, ApiError } from "@/lib/api";
import { type Category, categoryIndex } from "@/lib/categories";
import {
  consentManagerDomain,
  consentManagerTypes,
  datasetRegistryDomain,
  datasetRegistryTypes,
  purposeHash,
  signatureDeadline,
} from "@/lib/eip712";
import {
  acquireRelay,
  forgetNonce,
  markNonceUsed,
  type NonceScope,
  nextNonce,
  useRelayPending,
} from "@/lib/relay-nonces";
import { useSession } from "@/providers/session";
import { useWalletDrawer } from "@/providers/wallet-drawer";

const STALE_NONCE_MESSAGE =
  "The relayer rejected the signature: it was made for an outdated nonce, usually because another action from your wallet was recorded in the meantime. Please sign again.";

interface ActionOptions {
  /** Called once the wallet signed, before the relayer submits the transaction. */
  onSigned?: () => void;
}

/**
 * Owner actions. The wallet only signs an EIP-712 message; the backend relayer
 * submits it on-chain and pays the gas, so the owner needs no ETH.
 */
export function useLedgerActions() {
  const config = useConfig();
  const queryClient = useQueryClient();
  const { address, chainId } = useConnection();
  const { mutateAsync: signTypedData } = useSignTypedData();
  const { mutateAsync: switchChain } = useSwitchChain();
  const { open } = useWalletDrawer();
  const relayPending = useRelayPending();

  const requireOwner = useCallback(async (): Promise<Address> => {
    if (!address) {
      open("connect");
      throw new Error("Connect a wallet first");
    }
    // Wallets refuse typed data whose domain chainId differs from the active chain.
    if (chainId !== env.chain.id) {
      await switchChain({ chainId: env.chain.id });
    }
    return address;
  }, [address, chainId, open, switchChain]);

  const registryNonce = useCallback(
    (owner: Address) =>
      readContract(config, {
        ...datasetRegistry,
        chainId: env.chain.id,
        functionName: "nonces",
        args: [owner],
      }),
    [config],
  );

  const consentNonce = useCallback(
    (owner: Address) =>
      readContract(config, {
        ...consentManager,
        chainId: env.chain.id,
        functionName: "nonces",
        args: [owner],
      }),
    [config],
  );

  const refresh = useCallback(() => queryClient.invalidateQueries(), [queryClient]);

  /**
   * Runs one sign-and-relay round with a nonce that can't collide with another
   * signature of the same owner on the same contract.
   */
  const withNonce = useCallback(
    async <R,>(scope: NonceScope, owner: Address, run: (nonce: bigint) => Promise<R>): Promise<R> => {
      const release = acquireRelay(scope, owner);
      try {
        const onchain = await (scope === "registry" ? registryNonce : consentNonce)(owner);
        const nonce = nextNonce(scope, owner, onchain);
        const result = await run(nonce);
        markNonceUsed(scope, owner, nonce);
        return result;
      } catch (error) {
        // The contracts hash the current nonce into the signed message, so a stale
        // nonce surfaces as a signature from the wrong signer.
        if (error instanceof ApiError && error.code === "InvalidSigner") {
          forgetNonce(scope, owner);
          throw new ApiError(STALE_NONCE_MESSAGE, error.status, "StaleNonce", error.body);
        }
        throw error;
      } finally {
        release();
      }
    },
    [registryNonce, consentNonce],
  );

  return useMemo(
    () => ({
      /** A signed action is being relayed; start no other one until it finishes. */
      relayPending,

      async registerDataset(
        { cidDigest, category }: { cidDigest: Hex; category: Category },
        options: ActionOptions = {},
      ) {
        const owner = await requireOwner();
        const deadline = signatureDeadline();
        const categoryValue = categoryIndex(category);

        const result = await withNonce("registry", owner, async (nonce) => {
          const signature = await signTypedData({
            account: owner,
            domain: datasetRegistryDomain,
            types: datasetRegistryTypes,
            primaryType: "RegisterDataset",
            message: { owner, cidDigest, category: categoryValue, nonce, deadline },
          });
          options.onSigned?.();

          return api.relay.register({
            owner,
            cidDigest,
            category: categoryValue,
            deadline,
            signature,
          });
        });

        addLocalActivity({
          account: owner,
          kind: "register",
          title: `Registered dataset #${result.datasetId}`,
          description: category,
          txHash: result.txHash,
          blockNumber: result.blockNumber,
          href: `/datasets/${result.datasetId}`,
          datasetId: result.datasetId,
        });
        void refresh();
        return result;
      },

      async updateDataset(
        { datasetId, cidDigest }: { datasetId: string; cidDigest: Hex },
        options: ActionOptions = {},
      ) {
        const owner = await requireOwner();
        const deadline = signatureDeadline();

        const result = await withNonce("registry", owner, async (nonce) => {
          const signature = await signTypedData({
            account: owner,
            domain: datasetRegistryDomain,
            types: datasetRegistryTypes,
            primaryType: "UpdateDataset",
            message: { datasetId: BigInt(datasetId), cidDigest, nonce, deadline },
          });
          options.onSigned?.();

          return api.relay.update({
            datasetId: BigInt(datasetId),
            cidDigest,
            deadline,
            signature,
          });
        });

        addLocalActivity({
          account: owner,
          kind: "update",
          title: `Replaced file of dataset #${datasetId}`,
          txHash: result.txHash,
          blockNumber: result.blockNumber,
          href: `/datasets/${datasetId}`,
          datasetId,
        });
        void refresh();
        return result;
      },

      async deleteDataset({ datasetId }: { datasetId: string }, options: ActionOptions = {}) {
        const owner = await requireOwner();
        const deadline = signatureDeadline();

        const result = await withNonce("registry", owner, async (nonce) => {
          const signature = await signTypedData({
            account: owner,
            domain: datasetRegistryDomain,
            types: datasetRegistryTypes,
            primaryType: "DeleteDataset",
            message: { datasetId: BigInt(datasetId), nonce, deadline },
          });
          options.onSigned?.();

          return api.relay.delete({ datasetId: BigInt(datasetId), deadline, signature });
        });

        addLocalActivity({
          account: owner,
          kind: "delete",
          title: `Deleted dataset #${datasetId}`,
          description: "Key destroyed, file unreadable",
          txHash: result.txHash,
          blockNumber: result.blockNumber,
          href: `/datasets/${datasetId}`,
          datasetId,
        });
        void refresh();
        return result;
      },

      async grantConsent({
        datasetId,
        grantee,
        granteeLabel,
        purposeText,
        expiresAt,
      }: {
        datasetId: string;
        grantee: Address;
        granteeLabel?: string;
        purposeText: string;
        expiresAt: Date;
      }, options: ActionOptions = {}) {
        const owner = await requireOwner();
        const deadline = signatureDeadline();
        const purpose = purposeHash(purposeText);
        const expiresAtSeconds = BigInt(Math.floor(expiresAt.getTime() / 1000));

        const result = await withNonce("consent", owner, async (nonce) => {
          const signature = await signTypedData({
            account: owner,
            domain: consentManagerDomain,
            types: consentManagerTypes,
            primaryType: "GrantConsent",
            message: {
              datasetId: BigInt(datasetId),
              grantee,
              purpose,
              expiresAt: expiresAtSeconds,
              nonce,
              deadline,
            },
          });
          options.onSigned?.();

          return api.relay.grant({
            datasetId: BigInt(datasetId),
            grantee,
            purpose,
            purposeText,
            expiresAt: expiresAtSeconds,
            deadline,
            signature,
          });
        });

        addLocalActivity({
          account: owner,
          kind: "grant",
          title: `Granted consent on #${datasetId}`,
          description: `${granteeLabel ?? grantee} · ${purposeText}`,
          txHash: result.txHash,
          blockNumber: result.blockNumber,
          href: `/consents/${result.consentId}`,
          consentId: result.consentId,
          datasetId,
        });
        void refresh();
        return result;
      },

      async revokeConsent({
        datasetId,
        grantee,
        purpose,
        label,
      }: {
        datasetId: string;
        grantee: Address;
        purpose: Hex;
        label?: string;
      }, options: ActionOptions = {}) {
        const owner = await requireOwner();
        const deadline = signatureDeadline();

        const result = await withNonce("consent", owner, async (nonce) => {
          const signature = await signTypedData({
            account: owner,
            domain: consentManagerDomain,
            types: consentManagerTypes,
            primaryType: "RevokeConsent",
            message: { datasetId: BigInt(datasetId), grantee, purpose, nonce, deadline },
          });
          options.onSigned?.();

          return api.relay.revoke({
            datasetId: BigInt(datasetId),
            grantee,
            purpose,
            deadline,
            signature,
          });
        });

        addLocalActivity({
          account: owner,
          kind: "revoke",
          title: `Revoked consent on #${datasetId}`,
          description: label,
          txHash: result.txHash,
          blockNumber: result.blockNumber,
          href: `/consents/${result.consentId}`,
          consentId: result.consentId,
          datasetId,
        });
        void refresh();
        return result;
      },
    }),
    [relayPending, requireOwner, withNonce, signTypedData, refresh],
  );
}

/**
 * Calls an endpoint that needs the SIWE token, signing in first when needed and
 * once more if the backend says the token expired.
 */
export function useAuthedCall() {
  const { address } = useConnection();
  const { ensureToken, signIn, invalidate } = useSession();
  const { open } = useWalletDrawer();

  return useCallback(
    async <T,>(call: (token: string) => Promise<T>): Promise<T> => {
      if (!address) {
        open("connect");
        throw new Error("Connect a wallet first");
      }

      const token = await ensureToken();
      try {
        return await call(token);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          invalidate();
          const fresh = await signIn();
          return call(fresh.token);
        }
        throw error;
      }
    },
    [address, ensureToken, signIn, invalidate, open],
  );
}
