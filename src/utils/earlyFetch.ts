/**
 * Requests started by an inline script in `_document` before the JS bundles
 * have even downloaded, so their network latency overlaps script evaluation
 * and hydration instead of starting after them.
 */
export const EARLY_FETCH_GLOBAL = "__bookCookEarlyFetch";

export const SESSION_URL = "/api/auth/session";

/**
 * Past this age an unclaimed response may predate a mutation the user made,
 * so it is dropped rather than shown.
 */
export const EARLY_FETCH_MAX_AGE_MS = 10_000;

type EarlyFetchStore = {
  startedAt: number;
  responses: Record<string, Promise<Response> | undefined>;
  /** First-page size the script measured, when it requested the recipes list. */
  recipesPageSize?: number;
  /** Set when the script requested a single recipe instead. */
  recipeId?: string;
  /** Set when the script requested this week's plan instead. */
  planWeek?: { start: string; end: string };
};

export const getEarlyFetchStore = (): EarlyFetchStore | undefined =>
  typeof window === "undefined"
    ? undefined
    : ((window as unknown as Record<string, unknown>)[EARLY_FETCH_GLOBAL] as
        EarlyFetchStore | undefined);

/**
 * Hands over the early response for `url` at most once. Returns `undefined`
 * when there is none, so the caller fetches normally.
 */
export const takeEarlyResponse = (
  url: string,
): Promise<Response> | undefined => {
  const store = getEarlyFetchStore();
  const response = store?.responses[url];
  if (!store || !response) {
    return undefined;
  }
  delete store.responses[url];
  if (performance.now() - store.startedAt > EARLY_FETCH_MAX_AGE_MS) {
    return undefined;
  }
  return response;
};
