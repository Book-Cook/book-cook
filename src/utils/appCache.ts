import type {
  PersistedClient,
  Persister,
} from "@tanstack/react-query-persist-client";
import { del, get, set } from "idb-keyval";
import { signOut } from "next-auth/react";

import { SIGNED_IN_HINT_KEY } from "./signedInHint";

const QUERY_CACHE_KEY = "book-cook-query-cache";

/** Stores the React Query cache in IndexedDB so lists paint instantly on the next open. */
export const queryCachePersister: Persister = {
  persistClient: (client: PersistedClient) => set(QUERY_CACHE_KEY, client),
  restoreClient: () => get<PersistedClient>(QUERY_CACHE_KEY),
  removeClient: () => del(QUERY_CACHE_KEY),
};

export const setSignedInHint = (): void => {
  try {
    localStorage.setItem(SIGNED_IN_HINT_KEY, "1");
  } catch {
    // Storage can be unavailable (private mode); the hint is only an optimisation
  }
};

/** Forgets the signed-in hint and every cached response, so the next account starts clean. */
export const clearSignedInState = async (): Promise<void> => {
  try {
    localStorage.removeItem(SIGNED_IN_HINT_KEY);
  } catch {
    // See setSignedInHint
  }
  try {
    await queryCachePersister.removeClient();
  } catch {
    // IndexedDB can be unavailable; nothing was persisted then either
  }
};

/** Signs out after wiping local state, so cached recipes never leak to the next account. */
export const signOutAndClear = async (): Promise<void> => {
  await clearSignedInState();
  await signOut({ callbackUrl: "/" });
};
