"use client";

import { useCallback, useState } from "react";
import { type StepState } from "@/components/ui/modal";
import { describeError } from "@/lib/errors";

/** State machine for multi-step flows (sign → relay → store key, ...). */
export function useSteps<T extends string>(ids: readonly T[]) {
  const initial = useCallback(
    () => Object.fromEntries(ids.map((id) => [id, "pending"])) as Record<T, StepState>,
    // ids are static per component
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [states, setStates] = useState<Record<T, StepState>>(initial);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const set = useCallback((id: T, state: StepState) => {
    setStates((current) => ({ ...current, [id]: state }));
  }, []);

  const run = useCallback(
    async <R,>(id: T, task: () => Promise<R>): Promise<R> => {
      set(id, "active");
      try {
        const result = await task();
        set(id, "done");
        return result;
      } catch (cause) {
        set(id, "error");
        setError(describeError(cause));
        throw cause;
      }
    },
    [set],
  );

  /**
   * Runs an action that first asks the wallet for a signature and then waits
   * for the relayer, marking `signId` and `relayId` as it goes.
   */
  const runSigned = useCallback(
    async <R,>(
      signId: T,
      relayId: T,
      task: (options: { onSigned: () => void }) => Promise<R>,
    ): Promise<R> => {
      let signed = false;
      set(signId, "active");
      try {
        const result = await task({
          onSigned: () => {
            signed = true;
            set(signId, "done");
            set(relayId, "active");
          },
        });
        set(relayId, "done");
        return result;
      } catch (cause) {
        set(signed ? relayId : signId, "error");
        setError(describeError(cause));
        throw cause;
      }
    },
    [set],
  );

  const reset = useCallback(() => {
    setStates(initial());
    setError(null);
    setRunning(false);
  }, [initial]);

  /** Runs the flow, returning false when a step failed (the error is in `error`). */
  const execute = useCallback(async (flow: () => Promise<void>) => {
    setError(null);
    setRunning(true);
    try {
      await flow();
      return true;
    } catch {
      return false;
    } finally {
      setRunning(false);
    }
  }, []);

  return { states, set, run, runSigned, error, running, reset, execute };
}
