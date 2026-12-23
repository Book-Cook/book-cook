import type { QueryClient } from "@tanstack/react-query";

import { fetchJson } from "src/utils";
import type { RecipesResponse } from "./fetchAllRecipes";
import { fetchRecipe } from "./fetchRecipe";
import type { Recipe } from "../types";

const RECIPES_PER_REQUEST = 100;
const MAX_REQUESTS = 3;

const fetchRecipeTexts = async (): Promise<Recipe[]> => {
  const all: Recipe[] = [];
  for (let request = 0; request < MAX_REQUESTS; request++) {
    const offset = request * RECIPES_PER_REQUEST;
    const { recipes, hasMore } = await fetchJson<RecipesResponse>(
      `/api/recipes?include=data&offset=${offset}&limit=${RECIPES_PER_REQUEST}`,
    );
    all.push(...recipes);
    if (!hasMore) {
      break;
    }
  }
  return all;
};

/**
 * Every recipe the cook has, text included, kept as one cache entry. It backs
 * a recipe's first paint only; `["recipe", id]` stays the source of truth.
 */
export const recipeTextsQueryOptions = {
  queryKey: ["recipeTexts"],
  queryFn: fetchRecipeTexts,
};

/** The recipe as last downloaded in bulk, if this device has it. */
const findRecipeText = (
  queryClient: QueryClient,
  recipeId: string | undefined,
): Recipe | undefined =>
  queryClient
    .getQueryData<Recipe[]>(recipeTextsQueryOptions.queryKey)
    ?.find(({ _id }) => _id === recipeId);

/**
 * Shared by the card's prefetch and the recipe page: React Query ignores
 * `initialData` once a fetch is running, so whichever comes first must set it.
 */
export const recipeQueryOptions = (
  queryClient: QueryClient,
  recipeId: string | undefined,
) => ({
  queryKey: ["recipe", recipeId],
  queryFn: () => fetchRecipe(recipeId as string),
  // Shown at once and treated as old, so it is still checked for changes.
  initialData: () => findRecipeText(queryClient, recipeId),
  initialDataUpdatedAt: 0,
});
