import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import type { Category } from "src/recipeReader";
import { fetchJson } from "src/utils";
import type { Recipe } from "../types";

export type CommunityPage = {
  recipes: Recipe[];
  /** Where the next page starts; absent on the last. */
  next?: string;
  /** Those with something in them, on the first page of an unsearched list. */
  categories?: Category[];
};

export type SharedRecipe = Pick<
  Recipe,
  "_id" | "title" | "emoji" | "imageURL" | "createdAt" | "creatorName"
> & {
  data: string;
  /** The viewer's own recipe, or the copy they added. */
  inLibrary?: string;
};

/** Every list and recipe of Community, for refreshing them together. */
export const COMMUNITY_KEY = "community";

export type CommunitySort = "popular" | "new";

/** Fills every row at 2 to 6 across. */
const PAGE_SIZE = 60;

const fetchPage = (params: Record<string, string | undefined>) =>
  fetchJson<CommunityPage>(
    `/api/community?${new URLSearchParams(
      Object.entries(params).flatMap(([name, value]) =>
        value ? [[name, value]] : [],
      ),
    )}`,
  );

export const communityQueryOptions = ({
  search = "",
  category = "",
  sort,
}: {
  search?: string;
  category?: string;
  sort: CommunitySort;
}) =>
  infiniteQueryOptions({
    queryKey: [COMMUNITY_KEY, "list", "pages", search, category, sort],
    queryFn: ({ pageParam }) =>
      fetchPage({
        search,
        category,
        sort,
        after: pageParam,
        limit: String(PAGE_SIZE),
      }),
    initialPageParam: "",
    getNextPageParam: ({ next }) => next,
    staleTime: 60 * 1000,
  });

/** The best few, for showing beside the cook's own. */
export const communitySearchQueryOptions = (search: string, limit: number) =>
  queryOptions({
    queryKey: [COMMUNITY_KEY, "list", "search", search, limit],
    queryFn: () => fetchPage({ search, limit: String(limit) }),
    staleTime: 60 * 1000,
  });

// The id comes from the address bar: unescaped, it could reach other routes.
const sharedUrl = (id: string) => `/api/community/${encodeURIComponent(id)}`;

export const sharedRecipeQueryOptions = (id: string) =>
  queryOptions({
    queryKey: [COMMUNITY_KEY, "recipe", id],
    queryFn: () => fetchJson<SharedRecipe>(sharedUrl(id)),
    staleTime: 60 * 1000,
  });

const post = <T>(id: string, action: "add" | "report"): Promise<T> =>
  fetchJson<T>(sharedUrl(id), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });

export const addSharedRecipe = (id: string) =>
  post<{ recipeId: string }>(id, "add");

export const reportSharedRecipe = (id: string) => post<unknown>(id, "report");
