import { queryOptions } from "@tanstack/react-query";

import type { Category } from "src/recipeReader";
import { fetchJson } from "src/utils";
import type { Recipe } from "../types";

export type CommunityPage = {
  recipes: Recipe[];
  totalCount: number;
  /** Those with something in them. */
  categories: Category[];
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

export const communityQueryOptions = ({
  search = "",
  category,
  offset = 0,
  limit,
}: {
  search?: string;
  category?: string;
  offset?: number;
  limit: number;
}) =>
  queryOptions({
    queryKey: [COMMUNITY_KEY, "list", search, category ?? "", offset, limit],
    queryFn: () =>
      fetchJson<CommunityPage>(
        `/api/community?${new URLSearchParams({
          ...(search && { search }),
          ...(category && { category }),
          offset: String(offset),
          limit: String(limit),
        })}`,
      ),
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
