import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True after hydration; avoids rendering browser-only UI on the server. */
export function useIsClient() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
