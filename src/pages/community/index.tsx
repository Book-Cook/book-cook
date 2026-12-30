import * as React from "react";
import {
  CaretLeftIcon,
  MagnifyingGlassIcon,
  XIcon,
} from "@phosphor-icons/react";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import {
  communityFrontQueryOptions,
  communityQueryOptions,
  type CommunitySort,
  type Shelf,
  useAddShared,
} from "src/clientToServer/fetch/community";
import type { Recipe } from "src/clientToServer/types";
import {
  CATEGORIES,
  type Category,
  isNarrowing,
} from "src/utils/communityCategories";
import { toast } from "src/utils/toast";

import { Unauthorized } from "../../components";
import { Button } from "../../components/Button";
import {
  RecipeShelf,
  ShelfSkeleton,
} from "../../components/Community/RecipeShelf";
import { RecipeSortDropdown } from "../../components/RecipeSortDropdown";
import { SearchBox } from "../../components/SearchBox";
import { PageTitle } from "../../components/Typography";
import { VirtualizedRecipeList } from "../../components/VirtualizedRecipeList/VirtualizedRecipeList";
import { useIdleImport } from "../../hooks/useIdleImport";
import styles from "../../styles/Community.module.css";

const SORTS = [
  { value: "popular", label: "Popular" },
  { value: "new", label: "Newest" },
];

const SORT_TITLES = { popular: "Popular", new: "New" };

const SEARCH_PAUSE_MS = 250;

type Shown = {
  search?: string;
  categories?: Category[];
  sort?: CommunitySort;
};

const urlOf = ({ search, categories = [], sort }: Shown) => ({
  pathname: "/community",
  query: {
    ...(search && { search }),
    ...(categories.length > 0 && { category: categories.join(",") }),
    ...(sort && { sort }),
  },
});

const hrefOfShelf = (name: Shelf["name"]) => {
  if (name === "Popular" || name === "New") {
    return urlOf({ sort: name === "New" ? "new" : "popular" });
  }
  return urlOf({ categories: [name] });
};

/** One kind of dish at a time; Quick and Vegetarian go with any of them. */
const toggled = (chosen: Category[], one: Category): Category[] =>
  chosen.includes(one)
    ? chosen.filter((other) => other !== one)
    : [
        ...chosen.filter((other) => isNarrowing(one) || isNarrowing(other)),
        one,
      ];

const read = (value: string | string[] | undefined): string =>
  typeof value === "string" ? value : "";

const loadCollections = () =>
  import("../../components/Collections/RecipeCollections").then(
    (module) => module.RecipeCollections,
  );

/**
 * Recipes cooks have shared. Opens on a few short rows; searching or choosing
 * a kind lists everything that fits.
 */
export default function Community() {
  const router = useRouter();
  const { status } = useSession();
  const search = read(router.query.search);
  const chosen = read(router.query.category).split(",");
  const categories = CATEGORIES.filter((one) => chosen.includes(one));
  const asked = router.query.sort;
  const sort = asked === "new" ? "new" : "popular";
  const isFront = !search && categories.length === 0 && !asked;
  const isReady = status === "authenticated" && router.isReady;

  const front = useQuery({ ...communityFrontQueryOptions, enabled: isReady });
  const { data, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery({
      ...communityQueryOptions({
        search,
        category: categories.join(","),
        sort,
      }),
      enabled: isReady && !isFront,
      placeholderData: keepPreviousData,
    });
  const shelves = front.data?.shelves;
  // A handful of recipes needs no sorting into rows.
  const isSmall = isFront && shelves?.length === 1;
  const recipes = isFront
    ? (shelves?.[0]?.recipes ?? [])
    : (data?.pages.flatMap((page) => page.recipes) ?? []);

  const addShared = useAddShared();
  const [Collections, requestCollections] = useIdleImport(loadCollections);
  const [filing, setFiling] = React.useState<string>();
  const add = async ({ _id }: Recipe): Promise<void> => {
    const id = await addShared(_id);
    if (id) {
      toast.action("Added to your recipes", "Add to collection", () => {
        requestCollections();
        setFiling(id);
      });
    }
  };

  // What is typed goes in the address once typing pauses; undefined follows it.
  const [text, setText] = React.useState<string>();
  const sent = React.useRef(search);
  const show = (next: Shown): void => {
    sent.current = next.search ?? "";
    void router.replace(urlOf(next), undefined, { shallow: true });
  };
  const shown: Shown = {
    search,
    categories,
    sort: asked ? sort : undefined,
  };
  const showTyped = (): void => {
    const typed = text?.trim();
    if (typed !== undefined && typed !== search) {
      show({ ...shown, search: typed });
    }
  };
  React.useEffect(() => {
    const timer = setTimeout(showTyped, SEARCH_PAUSE_MS);
    return () => clearTimeout(timer);
    // Only typing sends it, not an address changed some other way.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  React.useEffect(() => {
    if (search !== sent.current) {
      sent.current = search;
      setText(undefined);
    }
  }, [search]);

  if (status === "unauthenticated") {
    return <Unauthorized />;
  }

  const chips = CATEGORIES.filter(
    (one) =>
      front.data?.categories.includes(one) === true || categories.includes(one),
  );
  const list = (
    <>
      <VirtualizedRecipeList
        shared
        onAdd={(recipe) => void add(recipe)}
        recipes={recipes}
        totalCount={recipes.length}
        currentPage={1}
        pageSize={Math.max(1, recipes.length)}
        isLoading={isFront ? false : !data && !error}
        error={isFront ? front.error : data ? null : error}
        onPageChange={() => undefined}
        onPageSizeChange={() => undefined}
        emptyStateMessage={
          search
            ? "Nothing found"
            : categories.length > 0
              ? "Nothing here yet"
              : "No recipes yet"
        }
        emptyStateHint={
          search
            ? "Try fewer or other words."
            : categories.length > 1
              ? "Try taking a filter off."
              : "To add yours, open one of your recipes and choose Share."
        }
      />
      {!isFront && hasNextPage && (
        <Button
          variant="secondary"
          className={styles.more}
          isLoading={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          Show more
        </Button>
      )}
    </>
  );

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        {isFront ? (
          <PageTitle as="h1" className={styles.title}>
            Community
          </PageTitle>
        ) : (
          <div className={styles.listTitle}>
            <Link
              href="/community"
              shallow
              className={styles.back}
              aria-label="Back to Community"
            >
              <CaretLeftIcon size={20} />
            </Link>
            <PageTitle as="h1" className={styles.title}>
              {search ? "Results" : (categories[0] ?? SORT_TITLES[sort])}
            </PageTitle>
          </div>
        )}
        <div className={styles.search}>
          <SearchBox
            placeholder="Search recipes"
            aria-label="Search Community"
            value={text ?? search}
            onChange={(_event, value) => setText(value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                showTyped();
                event.currentTarget.blur();
              }
            }}
            contentBefore={<MagnifyingGlassIcon size={16} />}
            enterKeyHint="search"
            autoComplete="off"
          />
        </div>
        {!isFront && (
          <RecipeSortDropdown
            options={SORTS}
            value={sort}
            onValueChange={(next) =>
              show({ ...shown, sort: next as CommunitySort })
            }
          />
        )}
      </div>
      {(chips.length > 1 || (isFront && !front.data && !front.error)) && (
        <nav className={styles.categories} aria-label="Categories">
          {chips.map((one) => {
            const isChosen = categories.includes(one);
            return (
              <Link
                key={one}
                href={urlOf({ ...shown, categories: toggled(categories, one) })}
                shallow
                scroll={false}
                className={styles.category}
                aria-current={isChosen || undefined}
              >
                {one}
                {isChosen && <XIcon size={12} weight="bold" aria-hidden />}
              </Link>
            );
          })}
        </nav>
      )}
      {isFront && !isSmall && !front.error ? (
        <div className={styles.shelves}>
          {shelves
            ? shelves.map((shelf) => (
                <RecipeShelf
                  key={shelf.name}
                  {...shelf}
                  moreHref={hrefOfShelf(shelf.name)}
                  onAdd={(recipe) => void add(recipe)}
                />
              ))
            : [0, 1, 2].map((index) => <ShelfSkeleton key={index} />)}
        </div>
      ) : (
        list
      )}
      {filing && Collections && (
        <Collections
          recipe={{ _id: filing, tags: [] }}
          onClose={() => setFiling(undefined)}
        />
      )}
    </div>
  );
}
