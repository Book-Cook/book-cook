import { useQueries, useQueryClient } from "@tanstack/react-query";

import { NO_GROCERIES } from "src/utils/groceryOps";
import {
  groceryList,
  type GroceryRow,
  type GrocerySection,
  recipePurchases,
  toggleRow,
} from "./groceryList";
import { useGroceries } from "./useGroceries";
import { isRecipeItem, newItemId, type PlanRecipeItem } from "../Plan/planApi";
import { addDays, fromIsoDate } from "../Plan/planDates";
import { usePlanRange } from "../Plan/usePlan";
import { useToday } from "../Plan/useToday";

import {
  recipeQueryOptions,
  recipeTextsQueryOptions,
} from "../../clientToServer/fetch/recipeTexts";
import { useHydrated } from "../../hooks/useHydrated";

const RECIPE_STALE_MS = 5 * 60 * 1000;

type GroceryList = {
  isLoading: boolean;
  /** By aisle; empty while loading. */
  sections: GrocerySection[];
  planFailed: boolean;
  isPlanEmpty: boolean;
  /** Planned recipes that couldn't be read, and those that list nothing. */
  missing: PlanRecipeItem[];
  bare: PlanRecipeItem[];
  /** Gives the new items' ids, as rows have them in `typed`. */
  add: (items: string[]) => string[];
  toggle: (row: GroceryRow) => void;
  remove: (row: GroceryRow) => void;
  retry: () => void;
};

/** What to buy for a week's plan, worked out as the plan changes. */
export const useGroceryList = (
  week: string,
  signedIn: boolean,
): GroceryList => {
  const queryClient = useQueryClient();
  const hydrated = useHydrated();
  const now = useToday();
  const plan = usePlanRange(week, addDays(week, 6), signedIn);
  const groceries = useGroceries(signedIn);

  // Days gone by were shopped for already.
  const planned = (plan.data ?? [])
    .filter(({ date }) => date >= now)
    .flatMap(({ items }) => items.filter(isRecipeItem));
  const recipeIds = [
    ...new Set(
      planned.filter(({ recipe }) => recipe).map(({ recipeId }) => recipeId),
    ),
  ];
  const recipes = useQueries({
    queries: recipeIds.map((id) => ({
      ...recipeQueryOptions(queryClient, id),
      // The cook's own recipes were just downloaded; no need to ask again.
      initialDataUpdatedAt: () =>
        queryClient.getQueryState(recipeTextsQueryOptions.queryKey)
          ?.dataUpdatedAt,
      staleTime: RECIPE_STALE_MS,
    })),
  });

  const textOf = (recipeId: string): string | undefined => {
    const recipe = recipes[recipeIds.indexOf(recipeId)]?.data;
    return recipe && (recipe.data ?? "");
  };
  const loaded = planned.filter(
    ({ recipeId }) => textOf(recipeId) !== undefined,
  );

  // A list that is still filling up would have items jumping about.
  const isLoading =
    !hydrated ||
    [plan, groceries, ...recipes].some(
      ({ isPending, fetchStatus, isError }) =>
        isPending && !isError && fetchStatus !== "paused",
    );
  const { change, data: state = NO_GROCERIES } = groceries;

  return {
    isLoading,
    sections: isLoading
      ? []
      : groceryList(
          loaded.map(({ id, scale, recipeId }) => ({
            entry: id,
            scale,
            text: textOf(recipeId) ?? "",
          })),
          state,
          fromIsoDate(now).setHours(0, 0, 0, 0),
        ),
    planFailed: !isLoading && !plan.data,
    isPlanEmpty: !isLoading && Boolean(plan.data) && planned.length === 0,
    missing: isLoading
      ? []
      : planned.filter(
          ({ recipe, recipeId }) => recipe && textOf(recipeId) === undefined,
        ),
    bare: isLoading
      ? []
      : loaded.filter(
          ({ recipeId }) =>
            recipePurchases(textOf(recipeId) ?? "").length === 0,
        ),
    add: (items) => {
      const added = items.map((text) => ({
        type: "add" as const,
        id: newItemId(),
        text,
      }));
      change(...added);
      return added.map(({ id }) => id);
    },
    toggle: (row) => change(...toggleRow(row, state.pantry)),
    remove: ({ typed }) =>
      change(...typed.map((id) => ({ type: "remove" as const, id }))),
    retry: () => {
      for (const query of [plan, groceries, ...recipes]) {
        if (!query.data) {
          void query.refetch();
        }
      }
    },
  };
};
