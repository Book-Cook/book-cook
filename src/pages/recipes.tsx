import * as React from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { recipesPageQueryOptions } from "src/clientToServer/fetch/fetchAllRecipes";
import {
  recipesPageOnDevice,
  recipeTextsQueryOptions,
} from "src/clientToServer/fetch/recipeTexts";
import { useFetchAllTags } from "src/clientToServer/fetch/useFetchAllTags";
import styles from "./recipes.module.css";
import { Unauthorized } from "../components";
import { MultiSelectMenu } from "../components/MultiSelectMenu";
import { RecipeSortDropdown } from "../components/RecipeSortDropdown";
import { SearchBox } from "../components/SearchBox";
import { PageTitle, BodyText } from "../components/Typography";
import { recipeListMarker } from "../components/VirtualizedRecipeList/gridLayout";
import { RecipesEarlySlot } from "../components/VirtualizedRecipeList/RecipesEarlySlot";
import { saveRecipesSnapshot } from "../components/VirtualizedRecipeList/recipesSnapshot";
import { VirtualizedRecipeList } from "../components/VirtualizedRecipeList/VirtualizedRecipeList";
import { useRecipeSort, useSearchBox } from "../context";
import { DEFAULT_RECIPE_SORT } from "../context/RecipeSortProvider/RecipeSortProvider";
import { useRecipeGridPageSize } from "../hooks";
import { useHydrated } from "../hooks/useHydrated";

export default function Recipes() {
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
  const [selectedTags, setSelectedTags] = React.useState<string[]>([]);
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

  // Reset to page 1 whenever search/sort/tags change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, sortOption, selectedTags]);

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
    selectedTags.length === 0 &&
    sortOption === DEFAULT_RECIPE_SORT;
  React.useEffect(() => {
    if (answer && isFirstPage && !isPlaceholderData && session) {
      saveRecipesSnapshot(pageSize, answer.recipes);
    }
  }, [answer, isFirstPage, isPlaceholderData, session, pageSize]);

  // Every tag in the collection, not just those on the recipes this page
  // happens to show
  const { availableTags } = useFetchAllTags();

  // Rendering `null` while the session resolves left the server emitting an
  // empty document and the browser showing a blank screen for a whole auth
  // round trip. The page chrome does not depend on the session, so it paints
  // immediately and only the list waits.
  if (!isSessionLoading && !session) {
    return <Unauthorized />;
  }

  const countLabel = !data
    ? "Loading your collection"
    : `${totalCount} recipe${totalCount !== 1 ? "s" : ""}${
        shownSearch ? ` matching "${shownSearch}"` : " in your collection"
      }${selectedTags.length > 0 ? ` with tags: ${selectedTags.join(", ")}` : ""}`;

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <PageTitle as="h1">My recipes</PageTitle>
        <div className={styles.search}>
          <SearchBox
            placeholder="Search recipes"
            aria-label="Search recipes"
            value={searchBoxValue}
            onChange={(_event, value) => onSearchBoxValueChange(value)}
            contentBefore={<MagnifyingGlassIcon size={16} />}
          />
        </div>
        <div className={styles.toolbar}>
          <BodyText>{countLabel}</BodyText>
          <div className={styles.controls}>
            <RecipeSortDropdown
              value={sortOption}
              onValueChange={onSortOptionChange}
            />
            <MultiSelectMenu
              options={availableTags}
              value={selectedTags}
              onChange={setSelectedTags}
              label="Filter by tags"
            />
          </div>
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
        />
      </div>
    </div>
  );
}
