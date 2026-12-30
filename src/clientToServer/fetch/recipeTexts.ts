import type { QueryClient } from "@tanstack/react-query";

import { fetchJson } from "src/utils";
import {
  type RecipesPageParams,
  type RecipesResponse,
  sortConfigOf,
} from "./fetchAllRecipes";
import { fetchRecipe } from "./fetchRecipe";
import type { Recipe } from "../types";

const RECIPES_PER_REQUEST = 100;
const MAX_REQUESTS = 10;

const fetchTextsFrom = (request: number): Promise<RecipesResponse> =>
  fetchJson<RecipesResponse>(
    `/api/recipes?include=data&offset=${request * RECIPES_PER_REQUEST}&limit=${RECIPES_PER_REQUEST}`,
  );

const fetchRecipeTexts = async (): Promise<Recipe[]> => {
  const first = await fetchTextsFrom(0);
  const requests = Math.min(
    Math.ceil(first.totalCount / RECIPES_PER_REQUEST),
    MAX_REQUESTS,
  );
  const rest = await Promise.all(
    Array.from({ length: Math.max(requests - 1, 0) }, (_, index) =>
      fetchTextsFrom(index + 1),
    ),
  );
  return [first, ...rest].flatMap(({ recipes }) => recipes);
};

/**
 * Every recipe the cook has, text included, kept as one cache entry. It backs
 * a recipe's first paint only; `["recipe", id]` stays the source of truth.
 */
export const recipeTextsQueryOptions = {
  queryKey: ["recipeTexts"],
  queryFn: fetchRecipeTexts,
};

const compare = (a: string, b: string): number => {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
};

/** False when the device may hold only some of the recipes. */
export const isEveryRecipe = (
  recipes: Recipe[] | undefined,
): recipes is Recipe[] =>
  recipes !== undefined && recipes.length < MAX_REQUESTS * RECIPES_PER_REQUEST;

/**
 * A page of the recipe list worked out on the device, with the same matching
 * and order as GET /api/recipes. Undefined when the device may not have every
 * recipe.
 */
export const recipesPageOnDevice = (
  recipes: Recipe[] | undefined,
  { search, sort, tags, page, pageSize }: RecipesPageParams,
): RecipesResponse | undefined => {
  if (!isEveryRecipe(recipes) || pageSize < 1) {
    return undefined;
  }
  const text = search.trim().toLowerCase();
  const { property, direction } = sortConfigOf(sort);
  const sign = direction === "asc" ? 1 : -1;
  const matches = recipes
    .filter(
      (recipe) =>
        (recipe.title ?? "").toLowerCase().includes(text) &&
        tags.every((tag) => recipe.tags?.includes(tag)),
    )
    .sort(
      (a, b) =>
        sign *
        (compare(a[property] ?? "", b[property] ?? "") ||
          compare(a._id, b._id)),
    );
  const start = (page - 1) * pageSize;
  return {
    recipes: matches.slice(start, start + pageSize),
    totalCount: matches.length,
    hasMore: start + pageSize < matches.length,
  };
};

/** Keeps the downloaded recipes in step with a save, without a refetch. */
export const storeRecipeText = (
  queryClient: QueryClient,
  recipe: Recipe,
): void => {
  queryClient.setQueryData<Recipe[]>(recipeTextsQueryOptions.queryKey, (old) =>
    old?.some(({ _id }) => _id === recipe._id)
      ? old.map((one) => (one._id === recipe._id ? recipe : one))
      : old && [recipe, ...old],
  );
};

export const removeRecipeText = (
  queryClient: QueryClient,
  recipeId: string,
): void => {
  queryClient.setQueryData<Recipe[]>(recipeTextsQueryOptions.queryKey, (old) =>
    old?.filter(({ _id }) => _id !== recipeId),
  );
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
