import * as React from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import {
  communityQueryOptions,
  type CommunitySort,
} from "src/clientToServer/fetch/community";
import type { Category } from "src/recipeReader";

import { Unauthorized } from "../../components";
import { Button } from "../../components/Button";
import { RecipeSortDropdown } from "../../components/RecipeSortDropdown";
import { SearchBox } from "../../components/SearchBox";
import { PageTitle } from "../../components/Typography";
import { VirtualizedRecipeList } from "../../components/VirtualizedRecipeList/VirtualizedRecipeList";
import styles from "../../styles/Community.module.css";

const SORTS = [
  { value: "popular", label: "Popular" },
  { value: "new", label: "Newest" },
];

const SEARCH_PAUSE_MS = 250;

type Shown = { search?: string; category?: string; sort?: CommunitySort };

const urlOf = ({ search, category, sort }: Shown) => ({
  pathname: "/community",
  query: {
    ...(search && { search }),
    ...(category && { category }),
    ...(sort === "new" && { sort }),
  },
});

const read = (value: string | string[] | undefined): string =>
  typeof value === "string" ? value : "";

/** Recipes cooks have shared: searched, or looked through by kind. */
export default function Community() {
  const router = useRouter();
  const { status } = useSession();
  const search = read(router.query.search);
  const category = read(router.query.category) || undefined;
  const sort = router.query.sort === "new" ? "new" : "popular";

  const { data, error, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteQuery({
      ...communityQueryOptions({ search, category, sort }),
      enabled: status === "authenticated" && router.isReady,
      placeholderData: keepPreviousData,
    });
  const recipes = data?.pages.flatMap((page) => page.recipes) ?? [];

  // A search answers without them; those already shown stay.
  const [categories, setCategories] = React.useState<Category[]>([]);
  const answered = data?.pages[0].categories;
  React.useEffect(() => {
    if (answered) {
      setCategories(answered);
    }
  }, [answered]);

  // What is typed goes in the address once typing pauses; undefined follows it.
  const [text, setText] = React.useState<string>();
  const sent = React.useRef(search);
  const show = (shown: Shown): void => {
    sent.current = shown.search ?? "";
    void router.replace(urlOf(shown), undefined, { shallow: true });
  };
  const showTyped = (): void => {
    const typed = text?.trim();
    if (typed !== undefined && typed !== search) {
      show({ search: typed, category, sort });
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

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <PageTitle as="h1" className={styles.title}>
          Community
        </PageTitle>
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
        <RecipeSortDropdown
          options={SORTS}
          value={sort}
          onValueChange={(next) =>
            show({ search, category, sort: next as CommunitySort })
          }
        />
      </div>
      {(categories.length > 1 || category) && (
        <nav className={styles.categories} aria-label="Categories">
          {[undefined, ...categories].map((one) => (
            <Link
              key={one ?? ""}
              href={urlOf({ search, category: one, sort })}
              shallow
              scroll={false}
              className={styles.category}
              aria-current={one === category ? "page" : undefined}
            >
              {one ?? "All"}
            </Link>
          ))}
        </nav>
      )}
      <VirtualizedRecipeList
        shared
        recipes={recipes}
        totalCount={recipes.length}
        currentPage={1}
        pageSize={Math.max(1, recipes.length)}
        isLoading={!data && !error}
        error={data ? null : error}
        onPageChange={() => undefined}
        onPageSizeChange={() => undefined}
        emptyStateMessage={
          search
            ? "Nothing found"
            : category
              ? "Nothing here yet"
              : "No recipes yet"
        }
        emptyStateHint={
          search
            ? "Try fewer or other words."
            : "To add yours, open one of your recipes and choose Share."
        }
      />
      {hasNextPage && (
        <Button
          variant="secondary"
          className={styles.more}
          isLoading={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          Show more
        </Button>
      )}
    </div>
  );
}
