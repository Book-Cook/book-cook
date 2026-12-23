import { useSyncExternalStore } from "react";

const noSubscription = (): (() => void) => () => undefined;

/**
 * False only while React adopts server-rendered HTML. Guards content the
 * build cannot know, such as today's date; client-side navigation gets `true`
 * on the first render, so nothing flashes.
 */
export const useHydrated = (): boolean =>
  useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
