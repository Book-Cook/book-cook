import * as React from "react";
import { CaretLeftIcon } from "@phosphor-icons/react";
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
  communityTagsQueryOptions,
  type CommunityQuery,
  type CommunitySort,
  type CommunitySource,
  useAddShared,
} from "src/clientToServer/fetch/community";
import { collectionTitle } from "src/utils/collections";
import { groupTags, isTagName, narrowingTags } from "src/utils/communityTags";

import { Unauthorized } from "../../components";
import { Button } from "../../components/Button";
import {
  communityUrl,
  shelfTitle,
  shelfUrl,
  withTagTyped,
} from "../../components/Community/communityUrl";
import { CookShelf } from "../../components/Community/CookShelf";
import { HeroRecipe } from "../../components/Community/HeroRecipe";
import {
  RecipeShelf,
  ShelfSkeleton,
} from "../../components/Community/RecipeShelf";
import { RecipeSortDropdown } from "../../components/RecipeSortDropdown";
import { SearchButton } from "../../components/SearchBox";
import { TagRow } from "../../components/TagRow/TagRow";
import { PageTitle } from "../../components/Typography";
import { VirtualizedRecipeList } from "../../components/VirtualizedRecipeList/VirtualizedRecipeList";
import { useIdleImport } from "../../hooks/useIdleImport";
import styles from "../../styles/Community.module.css";

const SORTS = [
  { value: "trending", label: "Trending" },
  { value: "top", label: "Top rated" },
  { value: "new", label: "Newest" },
];

const isSort = (value: string): value is CommunitySort =>
  SORTS.some((sort) => sort.value === value);

const isSource = (value: string): value is CommunitySource =>
  value === "following" || value === "picks";

const SUGGESTED_TAGS = 8;

/** Rows of recipes before the one of cooks. */
const COOKS_AFTER = 2;

type Shown = Omit<CommunityQuery, "cook">;

const read = (value: string | string[] | undefined): string =>
  typeof value === "string" ? value : "";

const loadSearch = () =>
  import("../../components/SearchSheet/SearchSheet").then(
    (module) => module.SearchSheet,
  );

/**
 * Recipes cooks have shared. Opens on a few short rows; searching or choosing
 * tags lists everything that fits.
 */
export default function Community() {
  const router = useRouter();
  const { status } = useSession();
  const { search, tags } = withTagTyped({
    search: read(router.query.search),
    tags: read(router.query.tags).split(",").filter(isTagName),
  });
  const askedSort = read(router.query.sort);
  const sort = isSort(askedSort) ? askedSort : undefined;
  const askedSource = read(router.query.from);
  const from = isSource(askedSource) ? askedSource : undefined;
  const shown: Shown = { search, tags, sort, from };
  const isFront = !search && tags.length === 0 && !sort && !from;
  const isReady = status === "authenticated" && router.isReady;

  const front = useQuery({ ...communityFrontQueryOptions, enabled: isReady });
  const { data, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery({
      ...communityQueryOptions(shown),
      enabled: isReady && !isFront,
      placeholderData: keepPreviousData,
    });
  const recipes = isFront
    ? []
    : (data?.pages.flatMap((page) => page.recipes) ?? []);

  const { data: allTags } = useQuery({
    ...communityTagsQueryOptions(""),
    enabled: isReady,
  });
  const addShared = useAddShared();
  const [Search, requestSearch] = useIdleImport(loadSearch);
  const [isSearching, setIsSearching] = React.useState(false);
  const show = (next: Shown): void => {
    void router.replace(communityUrl(next), undefined, { shallow: true });
  };
  const suggested = isFront
    ? (front.data?.tags ?? [])
    : narrowingTags(data?.pages[0].recipes ?? [], shown).slice(
        0,
        SUGGESTED_TAGS,
      );

  if (status === "unauthenticated") {
    return <Unauthorized />;
  }

  const title = (): string => {
    if (search) {
      return `“${search}”`;
    }
    if (from) {
      return shelfTitle({ name: from });
    }
    return tags.length > 0
      ? tags.map(collectionTitle).join(", ")
      : shelfTitle({ name: sort ?? "trending" });
  };
  const cooks = front.data && front.data.cooks.length > 0 && (
    <CookShelf cooks={front.data.cooks} />
  );
  const list = (
    <>
      <VirtualizedRecipeList
        shared
        onAdd={({ _id }) => void addShared(_id)}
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
            : tags.length > 0 || from
              ? "Nothing here yet"
              : "No recipes yet"
        }
        emptyStateHint={
          search
            ? "Try fewer or other words."
            : tags.length > 1
              ? "Try fewer tags."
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
              {title()}
            </PageTitle>
          </div>
        )}
        {!isFront && !from && (
          <RecipeSortDropdown
            options={SORTS}
            value={sort ?? "trending"}
            onValueChange={(next) =>
              show({ ...shown, sort: isSort(next) ? next : undefined })
            }
          />
        )}
      </div>
      <div className={styles.search}>
        <SearchButton
          label="Search Community"
          placeholder="Search recipes, ingredients or tags"
          value={search}
          onClick={() => {
            requestSearch();
            setIsSearching(true);
          }}
          onClear={() => show({ ...shown, search: "" })}
        />
      </div>
      {!from && (
        <TagRow
          chosen={tags}
          suggested={suggested}
          isNarrowing={!isFront}
          groups={groupTags(allTags ?? [])}
          hrefOf={(next) => communityUrl({ ...shown, tags: next })}
        />
      )}
      {isFront && !front.error && front.data?.shelves.length !== 0 ? (
        <div className={styles.shelves}>
          {front.data?.hero && (
            <HeroRecipe
              recipe={front.data.hero}
              onAdd={({ _id }) => void addShared(_id)}
            />
          )}
          {front.data
            ? front.data.shelves.map((shelf, index) => (
                <React.Fragment key={shelf.name}>
                  {index === COOKS_AFTER && cooks}
                  <RecipeShelf
                    name={shelfTitle(shelf)}
                    recipes={shelf.recipes}
                    moreHref={shelfUrl(shelf.name)}
                    onAdd={({ _id }) => void addShared(_id)}
                  />
                </React.Fragment>
              ))
            : [0, 1, 2].map((index) => <ShelfSkeleton key={index} />)}
          {front.data && front.data.shelves.length <= COOKS_AFTER && cooks}
        </div>
      ) : (
        list
      )}
      {isSearching && Search && (
        <Search
          inCommunity
          initialText={search}
          onClose={() => setIsSearching(false)}
        />
      )}
    </div>
  );
}
