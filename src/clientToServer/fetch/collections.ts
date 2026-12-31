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
import { updateRecipe } from "../post/saveRecipe";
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
    const edits = new Map(data?.map((one) => [one.name, one]));
    return collectionsOf(
      downloaded,
      (name) => edits.get(name)?.editedAt,
      data?.map(({ name }) => name),
      (name) => edits.get(name)?.used,
    );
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

type Save = {
  retag: (recipe: Recipe) => string[];
  relist: (listed: Collection[]) => Collection[];
  send: () => Promise<unknown>;
  failed: string;
};

/** Shows the change at once, and takes it back if it can't be saved. */
const saveCollections = async (
  queryClient: QueryClient,
  { retag, relist, send, failed }: Save,
): Promise<void> => {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: ["recipes"] }),
    queryClient.cancelQueries({ queryKey: ["collections"] }),
  ]);
  const before = queryClient.getQueryData<Recipe[]>(
    recipeTextsQueryOptions.queryKey,
  );
  const after = before?.map((recipe) => ({ ...recipe, tags: retag(recipe) }));
  if (after) {
    showRecipes(queryClient, after);
  }
  const { queryKey } = collectionsQueryOptions;
  const listed = queryClient.getQueryData(queryKey);
  queryClient.setQueryData(queryKey, listed && relist(listed));
  try {
    await send();
    for (const { _id, tags } of after ?? []) {
      queryClient.setQueryData<Recipe>(
        ["recipe", _id],
        (old) => old && { ...old, tags },
      );
    }
  } catch {
    toast.error(failed);
    if (before) {
      showRecipes(queryClient, before);
    }
    queryClient.setQueryData(queryKey, listed);
  }
  void queryClient.invalidateQueries({ queryKey: ["recipes"] });
  void queryClient.invalidateQueries({ queryKey: ["collections"] });
};

const editedNow = (
  listed: Collection[],
  name: string,
  from = name,
): Collection => ({
  ...(listed.find((one) => one.name === from) ?? { count: 0 }),
  name,
  editedAt: new Date().toISOString(),
});

/** Creates, renames, fills or deletes a collection. */
export const useChangeCollection = () => {
  const queryClient = useQueryClient();
  return (owner: string, change: CollectionChange): Promise<void> => {
    const { name, from, isDeleted } = change;
    return saveCollections(queryClient, {
      retag: (recipe) =>
        recipe.owner === owner
          ? changedTags(recipe._id, recipe.tags ?? [], change)
          : (recipe.tags ?? []),
      relist: (listed) => [
        ...(isDeleted ? [] : [editedNow(listed, name, from)]),
        ...listed.filter((one) => one.name !== name && one.name !== from),
      ],
      send: () =>
        fetchJson(COLLECTIONS_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(change),
        }),
      failed: "Couldn't save that tag. Try again.",
    });
  };
};

/** Puts one recipe in exactly these collections. */
export const useFileRecipe = () => {
  const queryClient = useQueryClient();
  return (
    recipe: { _id: string; tags?: string[] | null },
    tags: string[],
  ): Promise<void> => {
    const old = recipe.tags ?? [];
    const changed = [
      ...tags.filter((name) => !old.includes(name)),
      ...old.filter((name) => !tags.includes(name)),
    ];
    return saveCollections(queryClient, {
      retag: ({ _id, tags: current }) =>
        _id === recipe._id ? tags : (current ?? []),
      relist: (listed) => [
        ...changed.map((name) => editedNow(listed, name)),
        ...listed.filter(({ name }) => !changed.includes(name)),
      ],
      send: () => updateRecipe(recipe._id, { tags }),
      failed: "Couldn't change its tags. Try again.",
    });
  };
};
