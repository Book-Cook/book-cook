import {
  type QueryClient,
  queryOptions,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { purchaseTyped } from "src/recipeReader";
import { fetchJson } from "src/utils";
import { HttpError } from "src/utils/fetchJson";
import {
  applyGroceryOp,
  type GroceryOp,
  type GroceryState,
  MAX_OPS,
  NO_GROCERIES,
} from "src/utils/groceryOps";

/**
 * Changes wait in the cache, which is kept on the device, until the server has
 * them. Shops often have no signal, so ticking must not depend on one.
 */
type SavedGroceries = GroceryState & { unsent: GroceryOp[] };

const KEY = ["groceries"] as const;
const URL = "/api/groceries";

const RETRY_MS = 15 * 1000;

const EMPTY: SavedGroceries = { ...NO_GROCERIES, unsent: [] };

/** A device may still hold a list from before there was a pantry. */
const complete = (data?: Partial<SavedGroceries>): SavedGroceries => ({
  ...EMPTY,
  ...data,
});

/**
 * A food saved in a recipe's own words, by the name it has now that it is
 * recognised. Otherwise what was ticked off would be back on the list.
 */
const nameNow = (food: string): string =>
  food.startsWith("other:")
    ? purchaseTyped(food.slice("other:".length)).key
    : food;

const withNamesNow = (data: SavedGroceries): SavedGroceries => {
  const { ticks, pantry, places, ...rest } = complete(data);
  const renamed = <T extends { food: string }>(items: T[]): T[] =>
    items.map((item) => ({ ...item, food: nameNow(item.food) }));
  return {
    ...rest,
    ticks: renamed(ticks),
    places: renamed(places),
    pantry: [
      ...new Map(renamed(pantry).map((item) => [item.food, item])).values(),
    ],
  };
};

/** Takes away what was saved under an older name along with the new one. */
const withOldNames = (
  op: GroceryOp,
  { ticks, pantry }: GroceryState,
): GroceryOp => {
  const isOld = ({ food }: { food: string }) => nameNow(food) !== food;
  switch (op.type) {
    case "untick":
      return {
        ...op,
        items: [
          ...op.items,
          ...ticks
            .filter(isOld)
            .flatMap(({ entry, food }) =>
              op.items.some(
                (item) => item.entry === entry && item.food === nameNow(food),
              )
                ? [{ entry, food }]
                : [],
            ),
        ],
      };
    case "use":
      return {
        ...op,
        foods: [
          ...op.foods,
          ...pantry
            .filter(isOld)
            .map(({ food }) => food)
            .filter((food) => op.foods.includes(nameNow(food))),
        ],
      };
    default:
      return op;
  }
};

const saved = (queryClient: QueryClient): SavedGroceries =>
  complete(queryClient.getQueryData<SavedGroceries>(KEY));

const send = (ops: GroceryOp[]): Promise<GroceryState> =>
  fetchJson<GroceryState>(URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ops }),
    keepalive: true,
  });

/** Sends what is waiting, and brings back the list as the server has it. */
const exchange = async (queryClient: QueryClient): Promise<SavedGroceries> => {
  const ops = saved(queryClient).unsent.slice(0, MAX_OPS);
  let state: GroceryState;
  try {
    state =
      ops.length > 0 ? await send(ops) : await fetchJson<GroceryState>(URL);
  } catch (error) {
    if (!(error instanceof HttpError && error.status === 400)) {
      throw error;
    }
    // Refused for good; sending it again would block every later change.
    state = await fetchJson<GroceryState>(URL);
  }
  // Only added to at the end, so the rest was made while this was under way.
  const unsent = saved(queryClient).unsent.slice(ops.length);
  const now = Date.now();
  return {
    ...unsent.reduce<GroceryState>(
      (next, op) => applyGroceryOp(next, op, now),
      complete(state),
    ),
    unsent,
  };
};

const groceriesQueryOptions = (queryClient: QueryClient) =>
  queryOptions({
    queryKey: KEY,
    queryFn: () => exchange(queryClient),
    staleTime: 0,
  });

/** Sends every waiting change. Without a connection they stay on the device. */
export const sendGroceries = async (
  queryClient: QueryClient,
): Promise<void> => {
  try {
    while (saved(queryClient).unsent.length > 0) {
      await queryClient.fetchQuery(groceriesQueryOptions(queryClient));
    }
  } catch {
    // The page tries again by itself.
  }
};

export const useGroceries = (enabled: boolean) => {
  const queryClient = useQueryClient();
  const query = useQuery({
    ...groceriesQueryOptions(queryClient),
    enabled,
    select: withNamesNow,
    refetchOnWindowFocus: true,
    refetchInterval: ({ state }) =>
      state.data && state.data.unsent.length > 0 ? RETRY_MS : false,
  });
  const change = (...changes: GroceryOp[]): void => {
    const now = Date.now();
    queryClient.setQueryData<SavedGroceries>(KEY, (data) => {
      const old = complete(data);
      const ops = changes.map((op) => withOldNames(op, old));
      return {
        ...ops.reduce<GroceryState>(
          (state, op) => applyGroceryOp(state, op, now),
          old,
        ),
        unsent: [...old.unsent, ...ops],
      };
    });
    void sendGroceries(queryClient);
  };
  return { ...query, change };
};
