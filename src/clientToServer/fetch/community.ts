import {
  type InfiniteData,
  infiniteQueryOptions,
  type QueryClient,
  queryOptions,
  useQueryClient,
} from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { fetchJson } from "src/utils";
import { toast } from "src/utils/toast";
import { storeRecipeText } from "./recipeTexts";
import type { Cook, Recipe } from "../types/recipes.types";

export type CommunityPage = {
  recipes: Recipe[];
  /** Where the next page starts; absent on the last. */
  next?: string;
};

export type Shelf = {
  name:
    | "forYou"
    | "following"
    | "trending"
    | "picks"
    | "top"
    | "new"
    | (string & {});
  /** Of a tag: whether the viewer likes it, or might. */
  why?: "liked" | "try";
  recipes: Recipe[];
};

export type CommunityFront = {
  hero?: Recipe & { why: "picked" | "forYou" | "today" };
  shelves: Shelf[];
  /** The viewer's likes, then what is popular. */
  tags: string[];
  /** Some the viewer does not follow yet. */
  cooks: Cook[];
};

export type SharedRecipe = Pick<
  Recipe,
  | "_id"
  | "title"
  | "emoji"
  | "imageURL"
  | "createdAt"
  | "creatorName"
  | "cook"
  | "stars"
> & {
  tags: string[];
  data: string;
  /** The viewer's own recipe, or the copy they added. */
  inLibrary?: string;
  isOwn: boolean;
  views: number;
  adds: number;
  /** What the viewer rated it. */
  myStars?: number;
  myReview?: string;
  /** The viewer follows its cook. */
  isFollowing: boolean;
  isFeatured: boolean;
  /** The viewer may pick it for the front page. */
  canFeature: boolean;
};

/** Every list and recipe of Community, for refreshing them together. */
export const COMMUNITY_KEY = "community";

export type CommunitySort = "trending" | "top" | "new";

export type CommunitySource = "following" | "picks";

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
  // Made anew each day; until then it should stay as it was left.
  staleTime: 15 * 60 * 1000,
  gcTime: 60 * 60 * 1000,
});

/** Tags for what is being typed. */
export const communityTagsQueryOptions = (search: string) =>
  queryOptions({
    queryKey: [COMMUNITY_KEY, "tags", search],
    queryFn: () =>
      fetchJson<string[]>(
        `/api/community/tags?${new URLSearchParams({ search })}`,
      ),
    staleTime: 5 * 60 * 1000,
  });

export type CommunityQuery = {
  search?: string;
  tags?: string[];
  sort?: CommunitySort;
  from?: CommunitySource;
  /** Only this cook's. */
  cook?: string;
};

export const communityQueryOptions = ({
  tags = [],
  ...query
}: CommunityQuery) =>
  infiniteQueryOptions({
    queryKey: [COMMUNITY_KEY, "list", "pages", { ...query, tags }],
    queryFn: ({ pageParam }) =>
      fetchPage({
        ...query,
        tags: tags.join(","),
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

const MORE_LENGTH = 16;

/** Others with this tag, for under a recipe. */
export const communityMoreQueryOptions = (tag: string) =>
  queryOptions({
    queryKey: [COMMUNITY_KEY, "list", "more", tag],
    queryFn: () => fetchPage({ tags: tag, limit: String(MORE_LENGTH) }),
    staleTime: 5 * 60 * 1000,
  });

// The id comes from the address bar: unescaped, it could reach other routes.
const sharedUrl = (id: string) => `/api/community/${encodeURIComponent(id)}`;

export const sharedRecipeQueryOptions = (id: string) =>
  queryOptions({
    queryKey: [COMMUNITY_KEY, "recipe", id],
    queryFn: () => fetchJson<SharedRecipe>(sharedUrl(id)),
    staleTime: 60 * 1000,
  });

export type Review = {
  id: string;
  name: string;
  stars: number;
  text: string;
  at: string;
};

export type ReviewPage = {
  reviews: Review[];
  /** How many gave one star, two, and so on; with the first page. */
  spread?: number[];
  next?: string;
};

export const reviewsQueryOptions = (id: string) =>
  infiniteQueryOptions({
    queryKey: [COMMUNITY_KEY, "reviews", id],
    queryFn: ({ pageParam }) =>
      fetchJson<ReviewPage>(
        `${sharedUrl(id)}/reviews${pageParam && `?after=${pageParam}`}`,
      ),
    initialPageParam: "",
    getNextPageParam: ({ next }) => next,
    staleTime: 60 * 1000,
  });

/** What a list already says of a recipe, to show while the rest loads. */
export const listedRecipe = (
  queryClient: QueryClient,
  id: string,
): SharedRecipe | undefined => {
  const lists = queryClient.getQueriesData<
    CommunityFront | CommunityPage | InfiniteData<CommunityPage>
  >({ queryKey: [COMMUNITY_KEY, "list"] });
  for (const [, list] of lists) {
    const recipes = !list
      ? []
      : "shelves" in list
        ? [
            ...(list.hero ? [list.hero] : []),
            ...list.shelves.flatMap((shelf) => shelf.recipes),
          ]
        : "pages" in list
          ? list.pages.flatMap((page) => page.recipes)
          : list.recipes;
    const recipe = recipes.find(({ _id }) => _id === id);
    if (recipe) {
      return {
        ...recipe,
        tags: recipe.tags ?? [],
        data: "",
        isOwn: recipe.inLibrary === id,
        views: recipe.views ?? 0,
        adds: 0,
        isFollowing: false,
        isFeatured: false,
        canFeature: false,
      };
    }
  }
  return undefined;
};

type Action =
  | { action: "add" | "report" | "view" }
  | { action: "rate"; stars: number; text?: string }
  | { action: "reportReview"; review: string }
  | { action: "feature"; isFeatured: boolean };

const send = <T>(url: string, body: object): Promise<T> =>
  fetchJson<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

export const postShared = <T = unknown>(id: string, body: Action): Promise<T> =>
  send<T>(sharedUrl(id), body);

/**
 * Shown at once, and taken back if it can't be saved. Text that is not given
 * stays as it was. Says whether it was saved.
 */
export const useRateShared = () => {
  const queryClient = useQueryClient();
  return async (id: string, stars: number, text?: string): Promise<boolean> => {
    const { queryKey } = sharedRecipeQueryOptions(id);
    await queryClient.cancelQueries({ queryKey });
    const before = queryClient.getQueryData(queryKey);
    if (!before) {
      return false;
    }
    const { average = 0, count = 0 } = before.stars ?? {};
    const now = count + (stars ? 1 : 0) - (before.myStars ? 1 : 0);
    const sum = average * count + stars - (before.myStars ?? 0);
    queryClient.setQueryData(queryKey, {
      ...before,
      myStars: stars || undefined,
      myReview: stars && text !== "" ? (text ?? before.myReview) : undefined,
      stars: now > 0 ? { average: sum / now, count: now } : undefined,
    });
    try {
      await postShared(id, { action: "rate", stars, text });
      void queryClient.invalidateQueries({
        queryKey: reviewsQueryOptions(id).queryKey,
      });
      void queryClient.invalidateQueries({
        queryKey: [COMMUNITY_KEY, "list"],
        refetchType: "none",
      });
      return true;
    } catch {
      queryClient.setQueryData(queryKey, before);
      toast.error("Couldn't save your rating. Try again.");
      return false;
    }
  };
};

export type CookPage = Cook & {
  recipes: number;
  followers: number;
  isFollowing: boolean;
  isYou: boolean;
};

const cookUrl = (id: string) => `/api/cooks/${encodeURIComponent(id)}`;

export const cookQueryOptions = (id: string) =>
  queryOptions({
    queryKey: [COMMUNITY_KEY, "cook", id],
    queryFn: () => fetchJson<CookPage>(cookUrl(id)),
    staleTime: 60 * 1000,
  });

export const useFollow = () => {
  const queryClient = useQueryClient();
  return async (id: string, isFollowing: boolean): Promise<void> => {
    const show = (is: boolean): void => {
      queryClient.setQueryData(
        cookQueryOptions(id).queryKey,
        (old) =>
          old && {
            ...old,
            isFollowing: is,
            followers: old.followers + Number(is) - Number(old.isFollowing),
          },
      );
      queryClient.setQueriesData<SharedRecipe>(
        { queryKey: [COMMUNITY_KEY, "recipe"] },
        (old) => (old?.cook?.id === id ? { ...old, isFollowing: is } : old),
      );
    };
    show(isFollowing);
    try {
      await send(cookUrl(id), { isFollowing });
      void queryClient.invalidateQueries({ queryKey: [COMMUNITY_KEY, "list"] });
    } catch {
      show(!isFollowing);
      toast.error("Couldn't save that. Try again.");
    }
  };
};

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
    (old) =>
      old && {
        ...old,
        hero: old.hero?._id === id ? { ...old.hero, inLibrary } : old.hero,
        shelves: old.shelves.map(mark),
      },
  );
  queryClient.setQueriesData<InfiniteData<CommunityPage>>(
    { queryKey: [COMMUNITY_KEY, "list", "pages"] },
    (old) => old && { ...old, pages: old.pages.map(mark) },
  );
};

/** The copy in the library, and how it is filed there. */
export type AddedRecipe = { _id: string; tags: string[] };

/** Copies a shared recipe into the library. */
export const useAddShared = () => {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const viewer = session?.user?.id;
  return async (id: string): Promise<AddedRecipe | undefined> => {
    markInLists(queryClient, id, id);
    try {
      const [{ recipeId, tags }, recipe] = await Promise.all([
        postShared<{ recipeId: string; tags: string[] }>(id, {
          action: "add",
        }),
        queryClient.ensureQueryData(sharedRecipeQueryOptions(id)),
      ]);
      markInLists(queryClient, id, recipeId);
      queryClient.setQueryData(
        sharedRecipeQueryOptions(id).queryKey,
        (old) => old && { ...old, inLibrary: recipeId, adds: old.adds + 1 },
      );
      if (viewer) {
        const { title, emoji, imageURL, data, creatorName } = recipe;
        storeRecipeText(queryClient, {
          _id: recipeId,
          title,
          emoji,
          imageURL,
          data,
          tags,
          owner: viewer,
          isPublic: false,
          createdAt: new Date().toISOString(),
          copiedFrom: { id, name: creatorName },
        });
      }
      void queryClient.invalidateQueries({ queryKey: ["recipes"] });
      void queryClient.invalidateQueries({ queryKey: ["collections"] });
      return { _id: recipeId, tags };
    } catch {
      markInLists(queryClient, id, undefined);
      toast.error("Couldn't add that recipe. Try again.");
      return undefined;
    }
  };
};
