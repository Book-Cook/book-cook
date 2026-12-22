import { useCallback, useSyncExternalStore } from "react";

const matchesOnServer = (): boolean => false;

/**
 * Whether a media query matches. The first render of a server-rendered page
 * reports `false`, as the server did, and corrects itself before paint; reading
 * the real width straight away makes React discard the server's HTML.
 */
export const useMediaQuery = (query: string): boolean => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    matchesOnServer,
  );
};
