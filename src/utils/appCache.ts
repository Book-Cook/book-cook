import type {
  PersistedClient,
  Persister,
} from "@tanstack/react-query-persist-client";
import { del, get, set } from "idb-keyval";
import { signOut } from "next-auth/react";

import { RECENT_RECIPES_KEY } from "./recentRecipes";
import { SIGNED_IN_HINT_KEY } from "./signedInHint";
import { PLAN_SNAPSHOT_KEY } from "../components/Plan/planSnapshot";
import { RECIPES_SNAPSHOT_KEY } from "../components/VirtualizedRecipeList/recipesSnapshot";

const QUERY_CACHE_KEY = "book-cook-query-cache";

/** What the service worker keeps of one person: see next.config. */
const PERSONAL_CACHES = [
  "auth-session",
  "next-image",
  "recipe-photos",
  "static-image-assets",
];

const PERSIST_DELAY_MS = 1000;
const UNSENT_DELAY_MS = 50;

/** Whether it holds groceries that would be lost if the app closed now. */
const hasUnsent = ({ clientState }: PersistedClient): boolean =>
  clientState.queries.some(({ queryKey, state }) => {
    const data = state.data as { unsent?: unknown[] } | undefined;
    return queryKey[0] === "groceries" && Boolean(data?.unsent?.length);
  });

let pendingClient: PersistedClient | null = null;
let persistTimer: number | undefined;

const cancelPersist = (): void => {
  window.clearTimeout(persistTimer);
  persistTimer = undefined;
  pendingClient = null;
};

const persistNow = (): void => {
  const client = pendingClient;
  cancelPersist();
  if (client) {
    // Without storage the app just starts cold next time.
    set(QUERY_CACHE_KEY, client).catch(() => undefined);
  }
};

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      persistNow();
    }
  });
}

/**
 * Stores the React Query cache in IndexedDB so lists paint instantly on the
 * next open. React Query asks for a write on every cache event and each write
 * copies the whole cache, so they are batched to keep taps free of that work.
 */
export const queryCachePersister: Persister = {
  persistClient: (client: PersistedClient) => {
    pendingClient = client;
    if (hasUnsent(client)) {
      window.clearTimeout(persistTimer);
      persistTimer = window.setTimeout(persistNow, UNSENT_DELAY_MS);
    } else {
      persistTimer ??= window.setTimeout(persistNow, PERSIST_DELAY_MS);
    }
  },
  // Shown at once but always fetched again: it can lack what was changed just
  // before the app closed, or since then on another device.
  restoreClient: async () => {
    const client = await get<PersistedClient>(QUERY_CACHE_KEY);
    client?.clientState.queries.forEach(({ state }) => {
      state.isInvalidated = true;
    });
    return client;
  },
  removeClient: () => {
    cancelPersist();
    return del(QUERY_CACHE_KEY);
  },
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
    localStorage.removeItem(PLAN_SNAPSHOT_KEY);
    localStorage.removeItem(RECIPES_SNAPSHOT_KEY);
    localStorage.removeItem(RECENT_RECIPES_KEY);
  } catch {
    // See setSignedInHint
  }
  try {
    await queryCachePersister.removeClient();
  } catch {
    // IndexedDB can be unavailable; nothing was persisted then either
  }
  if ("caches" in window) {
    await Promise.all(PERSONAL_CACHES.map((name) => caches.delete(name))).catch(
      () => undefined,
    );
  }
};

/** Signs out after wiping local state, so cached recipes never leak to the next account. */
export const signOutAndClear = async (): Promise<void> => {
  await clearSignedInState();
  await signOut({ callbackUrl: "/" });
};
