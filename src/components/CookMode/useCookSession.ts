import { useCallback, useEffect, useState } from "react";

/**
 * A running or paused countdown. Running timers store when they end, not how
 * long is left, so they stay right across reloads, sleep and throttled tabs.
 */
export type CookTimer = {
  id: string;
  /** The step it was started from, so it can lead back there. */
  step: number;
  label: string;
  seconds: number;
  endsAt: number | null;
  /** Milliseconds left while paused. */
  remaining: number;
};

export type CookSession = {
  /** 0 is the ingredient list, 1…n the steps, n + 1 the finish. */
  page: number;
  /** Ingredients ticked off, by index. */
  checked: number[];
  scale: number;
  timers: CookTimer[];
};

type Stored = CookSession & { signature: string; savedAt: number };

const fresh = (scale: number): CookSession => ({
  page: 0,
  checked: [],
  scale,
  timers: [],
});

/** Progress older than this is a different cooking session. */
const STALE_AFTER = 12 * 60 * 60 * 1000;

const KEY_PREFIX = "bookcook.cook.";

const keyFor = (recipeId: string) => `${KEY_PREFIX}${recipeId}`;

/** The recipes left part-way through on this device. */
export const cooksUnderway = (): { id: string; scale: number }[] => {
  try {
    return Object.keys(window.localStorage).flatMap((key) => {
      if (!key.startsWith(KEY_PREFIX)) {
        return [];
      }
      const { page, scale, savedAt } = JSON.parse(
        window.localStorage.getItem(key) ?? "{}",
      ) as Stored;
      return page > 0 && Date.now() - savedAt < STALE_AFTER
        ? [{ id: key.slice(KEY_PREFIX.length), scale }]
        : [];
    });
  } catch {
    return [];
  }
};

const load = (recipeId: string, signature: string): CookSession | null => {
  try {
    const stored = JSON.parse(
      window.localStorage.getItem(keyFor(recipeId)) ?? "null",
    ) as Stored | null;
    if (
      stored?.signature !== signature ||
      Date.now() - stored.savedAt > STALE_AFTER
    ) {
      return null;
    }
    return {
      page: stored.page,
      checked: stored.checked,
      scale: stored.scale,
      timers: stored.timers,
    };
  } catch {
    return null;
  }
};

/** A cheap fingerprint, so progress saved against an edited recipe is dropped. */
export const signatureOf = (lines: string[]): string => {
  let hash = 5381;
  for (const char of lines.join("\n")) {
    hash = ((hash * 33) ^ char.charCodeAt(0)) >>> 0;
  }
  return hash.toString(36);
};

/**
 * Where the cook is in a recipe, saved as it changes, so leaving the page or
 * locking the phone picks up at the same step with the same timers.
 */
export const useCookSession = (
  recipeId: string,
  signature: string,
  initialScale = 1,
) => {
  const [initial] = useState(() => load(recipeId, signature));
  const [session, setSession] = useState<CookSession>(
    () => initial ?? fresh(initialScale),
  );

  useEffect(() => {
    try {
      const stored: Stored = { ...session, signature, savedAt: Date.now() };
      window.localStorage.setItem(keyFor(recipeId), JSON.stringify(stored));
    } catch {
      // Storage full or blocked: progress just isn't kept.
    }
  }, [recipeId, signature, session]);

  const update = useCallback(
    (change: (current: CookSession) => Partial<CookSession>) =>
      setSession((current) => ({ ...current, ...change(current) })),
    [],
  );

  const clear = useCallback(() => {
    setSession(fresh(initialScale));
  }, [initialScale]);

  return {
    session,
    update,
    clear,
    /** Opened part-way through an earlier session. */
    resumed: initial !== null && initial.page > 0,
  };
};
