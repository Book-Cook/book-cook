import * as React from "react";
import { CaretLeftIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { useCollections } from "src/clientToServer/fetch/collections";
import { recipesPageQueryOptions } from "src/clientToServer/fetch/fetchAllRecipes";
import {
  recipesPageOnDevice,
  recipeTextsQueryOptions,
} from "src/clientToServer/fetch/recipeTexts";
import { collectionTitle } from "src/utils/collections";
import styles from "./recipes.module.css";
import { Unauthorized } from "../components";
import { Button } from "../components/Button";
import { Collections } from "../components/Collections/Collections";
import { RecipeSortDropdown } from "../components/RecipeSortDropdown";
import { SearchBox } from "../components/SearchBox";
import { PageTitle } from "../components/Typography";
import { recipeListMarker } from "../components/VirtualizedRecipeList/gridLayout";
import { RecipesEarlySlot } from "../components/VirtualizedRecipeList/RecipesEarlySlot";
import { saveRecipesSnapshot } from "../components/VirtualizedRecipeList/recipesSnapshot";
import { VirtualizedRecipeList } from "../components/VirtualizedRecipeList/VirtualizedRecipeList";
import { useRecipeSort, useSearchBox } from "../context";
import { DEFAULT_RECIPE_SORT } from "../context/RecipeSortProvider/RecipeSortProvider";
import { useRecipeGridPageSize } from "../hooks";
import { useHydrated } from "../hooks/useHydrated";
import { useIdleImport } from "../hooks/useIdleImport";

const loadCollectionSheet = () =>
  import("../components/Collections/CollectionSheet").then(
    (module) => module.CollectionSheet,
  );

/** The cook's library: collections, then every recipe, or one collection. */
export default function Recipes() {
  const { collection } = useRouter().query;
  const name = typeof collection === "string" ? collection : "";
  const { onSearchBoxValueChange } = useSearchBox();
  const lastName = React.useRef(name);
  React.useEffect(() => {
    // What was searched for in one place isn't meant for the next.
    if (lastName.current !== name) {
      lastName.current = name;
      onSearchBoxValueChange("");
    }
  }, [name, onSearchBoxValueChange]);
  return <Library key={name} collection={name || undefined} />;
}

const Library = ({ collection }: { collection?: string }) => {
  const router = useRouter();
  const { searchBoxValue, onSearchBoxValueChange } = useSearchBox();

  // The box updates on every keystroke; the query waits for a pause in typing
  // so each character does not cost a request
  const [debouncedSearch, setDebouncedSearch] = React.useState(searchBoxValue);
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchBoxValue), 250);
    return () => clearTimeout(timer);
  }, [searchBoxValue]);
  const { data: session, status } = useSession();

  const { sortOption, onSortOptionChange } = useRecipeSort();
  const selectedTags = collection ? [collection] : [];
  const [CollectionSheet, requestSheet] = useIdleImport(loadCollectionSheet);
  const [isSheetOpen, setIsSheetOpen] = React.useState(false);
  const [currentPage, setCurrentPage] = React.useState(1);

  // Rounded to whole rows for the current column count so a full page never
  // leaves empty slots at the end of the grid
  const listRef = React.useRef<HTMLDivElement>(null);
  const measuredPageSize = useRecipeGridPageSize(listRef);
  const pageSize = measuredPageSize ?? 0;

  // When a resize changes the page size, move to the page that holds the
  // first recipe that was showing, so the view does not jump or run past
  // the last page
  const previousPageSizeRef = React.useRef(measuredPageSize);
  React.useEffect(() => {
    const previous = previousPageSizeRef.current;
    previousPageSizeRef.current = measuredPageSize;
    if (!previous || !measuredPageSize || previous === measuredPageSize) {
      return;
    }
    setCurrentPage(
      (page) => Math.floor(((page - 1) * previous) / measuredPageSize) + 1,
    );
  }, [measuredPageSize]);

  // Reset to page 1 whenever the search or sort changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, sortOption]);

  const {
    data: answer,
    isPlaceholderData,
    error,
  } = useQuery({
    ...recipesPageQueryOptions({
      search: debouncedSearch,
      sort: sortOption,
      tags: selectedTags,
      page: currentPage,
      pageSize,
    }),
    enabled: measuredPageSize !== null,
    // Paging, sorting and typing keep the current cards on screen until the
    // next page arrives instead of flashing skeletons.
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnMount: true,
  });

  // Read only; warmApp downloads it.
  const { data: downloaded } = useQuery({
    ...recipeTextsQueryOptions,
    enabled: false,
  });
  // The device answers every keystroke, filter and page at once; the server's
  // reply replaces it.
  const isTyping = searchBoxValue !== debouncedSearch;
  const onDevice =
    isTyping || !answer || isPlaceholderData
      ? recipesPageOnDevice(downloaded, {
          search: searchBoxValue,
          sort: sortOption,
          tags: selectedTags,
          page: isTyping ? 1 : currentPage,
          pageSize,
        })
      : undefined;
  const data = onDevice ?? answer;
  const shownSearch = onDevice ? searchBoxValue : debouncedSearch;

  const recipes = data?.recipes ?? [];
  const totalCount = data?.totalCount ?? 0;
  const isSessionLoading = status === "loading";
  // Cached or placeholder data is shown straight away; the list only waits
  // when there is nothing at all to show.
  // Not `isLoading`, which is false while the saved cache is restored.
  const isListLoading = !data && !error;

  const hydrated = useHydrated();
  const [openedHere] = React.useState(!hydrated);

  const isFirstPage =
    currentPage === 1 &&
    debouncedSearch === "" &&
    !collection &&
    sortOption === DEFAULT_RECIPE_SORT;
  const collections = useCollections();
  React.useEffect(() => {
    if (answer && isFirstPage && !isPlaceholderData && session) {
      saveRecipesSnapshot(pageSize, answer.recipes, collections);
    }
  }, [answer, isFirstPage, isPlaceholderData, session, pageSize, collections]);

  // Rendering `null` while the session resolves left the server emitting an
  // empty document and the browser showing a blank screen for a whole auth
  // round trip. The page chrome does not depend on the session, so it paints
  // immediately and only the list waits.
  if (!isSessionLoading && !session) {
    return <Unauthorized />;
  }

  const isSearching = shownSearch.trim() !== "";
  const isEmpty = data !== undefined && totalCount === 0 && !isSearching;
  const allTitle = collection ? "Recipes" : "All recipes";
  const openSheet = (): void => {
    requestSheet();
    setIsSheetOpen(true);
  };

  return (
    <div className={styles.pageContainer}>
      {collection && (
        <Link href="/recipes" className={styles.back}>
          <CaretLeftIcon size={16} />
          Home
        </Link>
      )}
      <div className={styles.header}>
        <PageTitle as="h1" className={styles.title}>
          {collection ? collectionTitle(collection) : "Home"}
        </PageTitle>
        <div className={styles.search}>
          <SearchBox
            placeholder="Search recipes"
            aria-label="Search recipes"
            value={searchBoxValue}
            onChange={(_event, value) => onSearchBoxValueChange(value)}
            contentBefore={<MagnifyingGlassIcon size={16} />}
          />
        </div>
      </div>
      {!collection && !isSearching && !isEmpty && (
        <Collections collections={collections} onNew={openSheet} />
      )}
      <div className={styles.toolbar}>
        <h2 className={styles.listTitle}>
          {isSearching ? "Results" : allTitle}
          {data && <span className={styles.count}>{totalCount}</span>}
        </h2>
        <div className={styles.controls}>
          {collection && (
            <Button variant="ghost" onClick={openSheet}>
              Edit
            </Button>
          )}
          <RecipeSortDropdown
            value={sortOption}
            onValueChange={onSortOptionChange}
          />
        </div>
      </div>
      <div ref={listRef} {...recipeListMarker}>
        {openedHere && isListLoading && <RecipesEarlySlot />}
        <VirtualizedRecipeList
          recipes={recipes}
          totalCount={totalCount}
          currentPage={onDevice && isTyping ? 1 : currentPage}
          pageSize={pageSize}
          isLoading={isListLoading}
          error={data ? null : error}
          onPageChange={setCurrentPage}
          onPageSizeChange={() => undefined}
          {...(isEmpty && {
            emptyStateMessage: collection
              ? "Nothing in this collection"
              : "No recipes yet",
            emptyStateHint: collection
              ? "Edit it to add recipes."
              : "Write one or import it with New recipe.",
          })}
        />
      </div>
      {CollectionSheet && isSheetOpen && (
        <CollectionSheet
          name={collection}
          onClose={() => setIsSheetOpen(false)}
          onSaved={(name) => {
            setIsSheetOpen(false);
            if (collection && name !== collection) {
              void router.replace({
                pathname: "/recipes",
                query: name ? { collection: name } : {},
              });
            }
          }}
        />
      )}
    </div>
  );
};
