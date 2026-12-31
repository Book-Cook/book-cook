import { useMemo } from "react";
import { queryOptions, useQuery } from "@tanstack/react-query";

import { fetchJson } from "src/utils";
import {
  type Collection,
  COLLECTIONS_URL,
  collectionsOf,
} from "src/utils/collections";
import { isEveryRecipe, recipeTextsQueryOptions } from "./recipeTexts";

export const collectionsQueryOptions = queryOptions({
  queryKey: ["collections", "edited"],
  queryFn: () => fetchJson<Collection[]>(COLLECTIONS_URL),
});

/**
 * The cook's tags, the most useful first. Counted from the recipes on the
 * device, so they are right the moment one changes; by the server until those
 * are downloaded. Only the server knows what was cooked lately.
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
    const used = new Map(data?.map((one) => [one.name, one.used]));
    return collectionsOf(downloaded, (name) => used.get(name));
  }, [downloaded, data]);
};
