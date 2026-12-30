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
  queryKey: ["collections", "edited"],
  queryFn: () => fetchJson<Collection[]>(COLLECTIONS_URL),
});

/**
 * Most recently edited first. What is in them comes from the recipes on the
 * device, so it is right the moment one changes; from the server until those
 * are downloaded. Only the server knows of edits made elsewhere.
 */
export const useCollections = (): Collection[] | undefined => {
  const { data: downloaded } = useQuery({
    ...recipeTextsQueryOptions,
    enabled: false,
  });
  const { data } = useQuery(collectionsQueryOptions);
  return useMemo(() => {
    if (!isEveryRecipe(downloaded)) {
      return data;
    }
    const edits = new Map(data?.map(({ name, editedAt }) => [name, editedAt]));
    return collectionsOf(downloaded, (name) => edits.get(name));
  }, [downloaded, data]);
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
    await Promise.all([
      queryClient.cancelQueries({ queryKey: ["recipes"] }),
      queryClient.cancelQueries({ queryKey: ["collections"] }),
    ]);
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
    const { queryKey } = collectionsQueryOptions;
    const listed = queryClient.getQueryData(queryKey);
    const editedAt = new Date().toISOString();
    queryClient.setQueryData(
      queryKey,
      listed && [
        {
          ...(listed.find(
            ({ name }) => name === (change.from ?? change.name),
          ) ?? { count: change.add.length, covers: [] }),
          name: change.name,
          editedAt,
        },
        ...listed.filter(
          ({ name }) => name !== change.name && name !== change.from,
        ),
      ],
    );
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
      queryClient.setQueryData(queryKey, listed);
    }
    void queryClient.invalidateQueries({ queryKey: ["recipes"] });
    void queryClient.invalidateQueries({ queryKey: ["collections"] });
  };
};
