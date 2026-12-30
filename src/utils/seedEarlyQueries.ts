import type { QueryClient } from "@tanstack/react-query";

import { getEarlyFetchStore } from "./earlyFetch";
import { collectionsQueryOptions } from "../clientToServer/fetch/collections";
import { recipesPageQueryOptions } from "../clientToServer/fetch/fetchAllRecipes";
import { fetchRecipe } from "../clientToServer/fetch/fetchRecipe";
import { planQueryOptions } from "../components/Plan/planApi";
import { DEFAULT_RECIPE_SORT } from "../context/RecipeSortProvider/RecipeSortProvider";

/**
 * Puts the requests the inline script already started into the cache as soon
 * as the client exists. Without this they sat unclaimed until the persisted
 * cache finished restoring from IndexedDB, because queries do not run while
 * it restores, so the cards waited on a disk read they did not need.
 */
export const seedEarlyQueries = (queryClient: QueryClient): void => {
  const store = getEarlyFetchStore();
  const recipeId = store?.recipeId;
  if (recipeId) {
    void queryClient.prefetchQuery({
      queryKey: ["recipe", recipeId],
      queryFn: () => fetchRecipe(recipeId),
    });
    return;
  }
  const planWeek = store?.planWeek;
  if (planWeek) {
    void queryClient.prefetchQuery(
      planQueryOptions(planWeek.start, planWeek.end),
    );
    return;
  }
  const pageSize = store?.recipesPageSize;
  if (!pageSize) {
    return;
  }
  void queryClient.prefetchQuery(
    recipesPageQueryOptions({
      search: "",
      sort: DEFAULT_RECIPE_SORT,
      tags: [],
      page: 1,
      pageSize,
    }),
  );
  void queryClient.prefetchQuery(collectionsQueryOptions);
};
