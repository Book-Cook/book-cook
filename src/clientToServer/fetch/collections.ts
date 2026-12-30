import { useMemo } from "react";
import {
  type QueryClient,
  queryOptions,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { fetchJson } from "src/utils";
import {
  changedTags,
  type Collection,
  type CollectionChange,
  COLLECTIONS_URL,
  collectionsOf,
} from "src/utils/collections";
import { toast } from "src/utils/toast";
import {
  isEveryRecipe,
  recipesPageOnDevice,
  recipeTextsQueryOptions,
} from "./recipeTexts";
import type { Recipe } from "../types";

export const collectionsQueryOptions = queryOptions({
  queryKey: ["collections"],
  queryFn: () => fetchJson<Collection[]>(COLLECTIONS_URL),
});

/**
 * Worked out from the recipes on the device, so they are right the moment a
 * recipe changes; from the server until those are downloaded.
 */
export const useCollections = (): Collection[] | undefined => {
  const { data: downloaded } = useQuery({
    ...recipeTextsQueryOptions,
    enabled: false,
  });
  const onDevice = useMemo(
    () => (isEveryRecipe(downloaded) ? collectionsOf(downloaded) : undefined),
    [downloaded],
  );
  const { data } = useQuery({
    ...collectionsQueryOptions,
    enabled: !onDevice,
  });
  return onDevice ?? data;
};

/** Puts the recipes, and every list page made from them, in the cache. */
const showRecipes = (queryClient: QueryClient, recipes: Recipe[]): void => {
  queryClient.setQueryData(recipeTextsQueryOptions.queryKey, recipes);
  for (const { queryKey } of queryClient
    .getQueryCache()
    .findAll({ queryKey: ["recipes"] })) {
    const [, search, sort, tags, page, pageSize] = queryKey as [
      string,
      string,
      string,
      string[],
      number,
      number,
    ];
    const shown = recipesPageOnDevice(recipes, {
      search,
      sort,
      tags,
      page,
      pageSize,
    });
    if (shown && queryClient.getQueryData(queryKey)) {
      queryClient.setQueryData(queryKey, shown);
    }
  }
};

/** Shows the change at once, and takes it back if it can't be saved. */
export const useChangeCollection = () => {
  const queryClient = useQueryClient();
  return async (owner: string, change: CollectionChange): Promise<void> => {
    await queryClient.cancelQueries({ queryKey: ["recipes"] });
    const before = queryClient.getQueryData<Recipe[]>(
      recipeTextsQueryOptions.queryKey,
    );
    const after = before?.map((recipe) =>
      recipe.owner === owner
        ? {
            ...recipe,
            tags: changedTags(recipe._id, recipe.tags ?? [], change),
          }
        : recipe,
    );
    if (after) {
      showRecipes(queryClient, after);
    }
    try {
      await fetchJson(COLLECTIONS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
      for (const { _id, tags } of after ?? []) {
        queryClient.setQueryData<Recipe>(
          ["recipe", _id],
          (old) => old && { ...old, tags },
        );
      }
    } catch {
      toast.error("Couldn't save that collection. Try again.");
      if (before) {
        showRecipes(queryClient, before);
      }
    }
    void queryClient.invalidateQueries({ queryKey: ["recipes"] });
    void queryClient.invalidateQueries({ queryKey: ["collections"] });
  };
};
