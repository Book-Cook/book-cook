import {
  type InfiniteData,
  infiniteQueryOptions,
  type QueryClient,
  queryOptions,
  useQueryClient,
} from "@tanstack/react-query";
import { signIn, useSession } from "next-auth/react";

import { fetchJson } from "src/utils";
import { SAVING } from "src/utils/saving";
import { hasSignedInHint } from "src/utils/signedInHint";
import { toast } from "src/utils/toast";
import { removeRecipeText, storeRecipeText } from "./recipeTexts";
import { deleteRecipe } from "../delete/deleteRecipe";
import type { Cook, Credit, Recipe } from "../types/recipes.types";

export type CommunityPage = {
  recipes: Recipe[];
  /** What was searched for is this tag, so the list is of that. */
  tag?: string;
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
  canAddCookbooks: boolean;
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
  | "isFork"
> & {
  basedOn?: Credit;
  /** Where that one began, when it was a version too. */
  original?: Credit;
  tags: string[];
  data: string;
  editedAt?: string;
  /** The viewer's own recipe, or the copy they added. */
  inLibrary?: string;
  isOwn: boolean;
  /** Only its link opens it: it isn't in Community, or open to reviews. */
  isUnlisted?: boolean;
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

/** Tags for what is being typed; the liveliest, given nothing. */
export const communityTagsQueryOptions = (
  typed: string,
  /** Only tags that leave some of this list. */
  { search = "", tags = [] }: { search?: string; tags?: string[] } = {},
) =>
  queryOptions({
    queryKey: [COMMUNITY_KEY, "tags", typed, search, ...tags],
    queryFn: () =>
      fetchJson<string[]>(
        `/api/community/tags?${new URLSearchParams({
          search: typed,
          ...(search && { within: search }),
          ...(tags.length > 0 && { tags: tags.join(",") }),
        })}`,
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
  /** It is a cookbook, and the viewer may take it out of Community. */
  canRemove: boolean;
};

export const cookUrl = (id: string) => `/api/cooks/${encodeURIComponent(id)}`;

export const cookQueryOptions = (id: string) =>
  queryOptions({
    queryKey: [COMMUNITY_KEY, "cook", id],
    queryFn: () => fetchJson<CookPage>(cookUrl(id)),
    staleTime: 60 * 1000,
  });

/** Has a visitor sign in first, to come back to `path`; says if it did. */
const useSignInFirst = () => {
  const { status } = useSession();
  return (path: string): boolean => {
    const isVisitor = status !== "authenticated" && !hasSignedInHint();
    if (isVisitor) {
      void signIn("google", { callbackUrl: path });
    }
    return isVisitor;
  };
};

export const useFollow = () => {
  const queryClient = useQueryClient();
  const signInFirst = useSignInFirst();
  return async (id: string, isFollowing: boolean): Promise<void> => {
    if (signInFirst(`/cooks/${id}`)) {
      return;
    }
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

/** Says where in the library these are, or that they are not, wherever shown. */
const markSaved = (
  queryClient: QueryClient,
  isIt: (recipe: { _id: string; inLibrary?: string }) => boolean,
  inLibrary: string | undefined,
): void => {
  const mark = <T extends { _id: string; inLibrary?: string }>(recipe: T): T =>
    isIt(recipe) ? { ...recipe, inLibrary } : recipe;
  const markAll = <T extends { recipes: Recipe[] }>(part: T): T => ({
    ...part,
    recipes: part.recipes.map(mark),
  });
  queryClient.setQueriesData<
    CommunityFront | CommunityPage | InfiniteData<CommunityPage>
  >({ queryKey: [COMMUNITY_KEY, "list"] }, (old) => {
    if (!old) {
      return old;
    }
    if ("shelves" in old) {
      return {
        ...old,
        hero: old.hero && mark(old.hero),
        shelves: old.shelves.map(markAll),
      };
    }
    return "pages" in old
      ? { ...old, pages: old.pages.map(markAll) }
      : markAll(old);
  });
  queryClient.setQueriesData<SharedRecipe>(
    { queryKey: [COMMUNITY_KEY, "recipe"] },
    (old) => old && mark(old),
  );
};

/** After a copy is deleted: what it was a copy of can be saved again. */
export const forgetCopy = (queryClient: QueryClient, copyId: string): void =>
  markSaved(
    queryClient,
    ({ _id, inLibrary }) => inLibrary === copyId && _id !== copyId,
    undefined,
  );

/** Deletes the copy of a shared recipe from the library. */
export const useRemoveSaved = () => {
  const queryClient = useQueryClient();
  return async (copyId: string): Promise<void> => {
    try {
      await deleteRecipe(copyId);
      forgetCopy(queryClient, copyId);
      removeRecipeText(queryClient, copyId);
      for (const queryKey of [["recipes"], ["collections"], ["plan"]]) {
        void queryClient.invalidateQueries({ queryKey });
      }
      toast.success("Removed from your recipes");
    } catch {
      toast.error("Couldn't remove that recipe. Try again.");
    }
  };
};

/** Copies a shared recipe into the library, and says so. */
export const useAddShared = () => {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const viewer = session?.user?.id;
  const signInFirst = useSignInFirst();
  return async (id: string): Promise<void> => {
    if (signInFirst(`/community/${id}`)) {
      return;
    }
    const mark = (inLibrary: string | undefined): void =>
      markSaved(queryClient, ({ _id }) => _id === id, inLibrary);
    mark(SAVING);
    try {
      const [{ recipeId, tags }, recipe] = await Promise.all([
        postShared<{ recipeId: string; tags: string[] }>(id, {
          action: "add",
        }),
        queryClient.ensureQueryData(sharedRecipeQueryOptions(id)),
      ]);
      mark(recipeId);
      queryClient.setQueryData(
        sharedRecipeQueryOptions(id).queryKey,
        (old) => old && { ...old, adds: old.adds + 1 },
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
      toast.success("Saved to your recipes");
    } catch {
      mark(undefined);
      toast.error("Couldn't save that recipe. Try again.");
    }
  };
};
