import { useSyncExternalStore } from "react";

/**
 * Shared clock ticking every 30 seconds. Returns 0 while prerendering on the
 * server, so no component reads the current time during prerender.
 */
const TICK_MS = 30_000;

let current = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(() => {
      current = Date.now();
      listeners.forEach((l) => l());
    }, TICK_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

function getSnapshot() {
  if (current === 0) current = Date.now();
  return current;
}

export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}
