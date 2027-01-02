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
import { freshFood } from "../Pantry/pantryRows";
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
  add: (items: string[]) => void;
  /** `before` is the row as it was before it was first tapped. */
  toggle: (row: GroceryRow, before?: GroceryRow) => void;
  remove: (row: GroceryRow) => void;
  retry: () => void;
};

/** What to buy for seven days of the plan, worked out as it changes. */
export const useGroceryList = (
  start: string,
  signedIn: boolean,
): GroceryList => {
  const queryClient = useQueryClient();
  const hydrated = useHydrated();
  const now = useToday();
  const plan = usePlanRange(start, addDays(start, 6), signedIn);
  const groceries = useGroceries(signedIn);

  const planned = (plan.data ?? []).flatMap(({ items }) =>
    items.filter(isRecipeItem),
  );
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
  const pantry = freshFood(state, now);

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
          { ...state, pantry },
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
    add: (items) =>
      change(
        ...items.map((text) => ({
          type: "add" as const,
          id: newItemId(),
          text,
        })),
      ),
    toggle: (row, before) => {
      const isPast =
        state.pantry.some(({ food }) => food === row.key) &&
        !pantry.some(({ food }) => food === row.key);
      change(
        // The new one takes its place, rather than adding to it.
        ...(isPast ? [{ type: "use" as const, foods: [row.key] }] : []),
        ...toggleRow(row, pantry, before),
      );
    },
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
