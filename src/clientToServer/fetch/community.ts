import {
  type InfiniteData,
  infiniteQueryOptions,
  type QueryClient,
  queryOptions,
  useQueryClient,
} from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { fetchJson } from "src/utils";
import type { Category } from "src/utils/communityCategories";
import { toast } from "src/utils/toast";
import { storeRecipeText } from "./recipeTexts";
import type { Recipe } from "../types";

export type CommunityPage = {
  recipes: Recipe[];
  /** Where the next page starts; absent on the last. */
  next?: string;
};

export type Shelf = {
  name: "Popular" | "New" | Category;
  recipes: Recipe[];
};

export type CommunityFront = {
  /** Only one when there are few recipes, holding them all. */
  shelves: Shelf[];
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

export const communityFrontQueryOptions = queryOptions({
  queryKey: [COMMUNITY_KEY, "list", "front"],
  queryFn: () => fetchJson<CommunityFront>("/api/community/front"),
  staleTime: 60 * 1000,
});

export const communityQueryOptions = ({
  search,
  category,
  sort,
}: {
  search: string;
  /** Several, as "Dinner,Quick". */
  category: string;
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

const addSharedRecipe = (id: string) => post<{ recipeId: string }>(id, "add");

export const reportSharedRecipe = (id: string) => post<unknown>(id, "report");

/** Marks it in every list, or takes the mark away. */
const markInLists = (
  queryClient: QueryClient,
  id: string,
  inLibrary: string | undefined,
): void => {
  const mark = <T extends { recipes: Recipe[] }>(part: T): T => ({
    ...part,
    recipes: part.recipes.map((recipe) =>
      recipe._id === id ? { ...recipe, inLibrary } : recipe,
    ),
  });
  queryClient.setQueryData(
    communityFrontQueryOptions.queryKey,
    (old) => old && { ...old, shelves: old.shelves.map(mark) },
  );
  queryClient.setQueriesData<InfiniteData<CommunityPage>>(
    { queryKey: [COMMUNITY_KEY, "list", "pages"] },
    (old) => old && { ...old, pages: old.pages.map(mark) },
  );
};

/** Copies a shared recipe into the library; resolves to its id there. */
export const useAddShared = () => {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const viewer = session?.user?.id;
  return async (id: string): Promise<string | undefined> => {
    markInLists(queryClient, id, id);
    try {
      const [{ recipeId }, recipe] = await Promise.all([
        addSharedRecipe(id),
        queryClient.ensureQueryData(sharedRecipeQueryOptions(id)),
      ]);
      markInLists(queryClient, id, recipeId);
      queryClient.setQueryData(
        sharedRecipeQueryOptions(id).queryKey,
        (old) => old && { ...old, inLibrary: recipeId },
      );
      if (viewer) {
        const { title, emoji, imageURL, data, creatorName } = recipe;
        storeRecipeText(queryClient, {
          _id: recipeId,
          title,
          emoji,
          imageURL,
          data,
          tags: [],
          owner: viewer,
          isPublic: false,
          createdAt: new Date().toISOString(),
          copiedFrom: { id, name: creatorName },
        });
      }
      void queryClient.invalidateQueries({ queryKey: ["recipes"] });
      return recipeId;
    } catch {
      markInLists(queryClient, id, undefined);
      toast.error("Couldn't add that recipe. Try again.");
      return undefined;
    }
  };
};
