import { queryOptions } from "@tanstack/react-query";

import { fetchJson } from "src/utils";
import type { Recipe } from "../types";

const sortOptions = {
  dateNewest: { property: "createdAt", direction: "desc" },
  dateOldest: { property: "createdAt", direction: "asc" },
  ascTitle: { property: "title", direction: "asc" },
  descTitle: { property: "title", direction: "desc" },
} as const;

export const sortConfigOf = (
  sort: string,
): (typeof sortOptions)[keyof typeof sortOptions] =>
  sortOptions[sort as keyof typeof sortOptions] ?? sortOptions.dateNewest;

export interface RecipesResponse {
  recipes: Recipe[];
  totalCount: number;
  hasMore: boolean;
}

export interface FetchRecipesParams {
  searchBoxValue: string;
  orderBy: string;
  selectedTags?: string[];
  offset?: number;
  limit?: number;
}

export const fetchAllRecipes = async (
  searchBoxValue: string,
  orderBy: string,
  selectedTags: string[] = [],
): Promise<Recipe[]> => {
  const response = await fetchRecipesPaginated({
    searchBoxValue,
    orderBy,
    selectedTags,
  });
  return response.recipes;
};

export const buildRecipesUrl = ({
  searchBoxValue,
  orderBy,
  selectedTags = [],
  offset = 0,
  limit = 20,
}: FetchRecipesParams): string => {
  const sortConfig = sortConfigOf(orderBy);

  let url = `/api/recipes?search=${encodeURIComponent(searchBoxValue)}&sortProperty=${encodeURIComponent(
    sortConfig.property,
  )}&sortDirection=${encodeURIComponent(sortConfig.direction)}`;

  if (selectedTags.length > 0) {
    const tagsParam = selectedTags
      .map((tag) => `tags=${encodeURIComponent(tag)}`)
      .join("&");
    url += `&${tagsParam}`;
  }

  url += `&offset=${offset}&limit=${limit}`;

  return url;
};

export const fetchRecipesPaginated = async (
  params: FetchRecipesParams,
): Promise<RecipesResponse> => fetchJson(buildRecipesUrl(params));

export interface RecipesPageParams {
  search: string;
  sort: string;
  tags: string[];
  page: number;
  pageSize: number;
}

/**
 * The one definition of a recipes page query, shared by the gallery and the
 * cold-load seed so both always address the same cache entry.
 */
export const recipesPageQueryOptions = ({
  search,
  sort,
  tags,
  page,
  pageSize,
}: RecipesPageParams) =>
  queryOptions({
    queryKey: ["recipes", search, sort, tags, page, pageSize],
    queryFn: () =>
      fetchRecipesPaginated({
        searchBoxValue: search,
        orderBy: sort,
        selectedTags: tags,
        offset: (page - 1) * pageSize,
        limit: pageSize,
      }),
  });
