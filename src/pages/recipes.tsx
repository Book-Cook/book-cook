import * as React from "react";
import { PlusIcon } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { recipesPageQueryOptions } from "src/clientToServer/fetch/fetchAllRecipes";
import {
  recipesPageOnDevice,
  recipeTextsQueryOptions,
} from "src/clientToServer/fetch/recipeTexts";
import type { Recipe } from "src/clientToServer/types";
import styles from "./recipes.module.css";
import { Unauthorized } from "../components";
import { Button } from "../components/Button";
import { CollectionHeader } from "../components/Collections/CollectionHeader";
import { LibraryHeading } from "../components/Collections/LibraryHeading";
import { RecipeSortDropdown } from "../components/RecipeSortDropdown";
import { recipeListMarker } from "../components/VirtualizedRecipeList/gridLayout";
import { RecipesEarlySlot } from "../components/VirtualizedRecipeList/RecipesEarlySlot";
import { saveRecipesSnapshot } from "../components/VirtualizedRecipeList/recipesSnapshot";
import { VirtualizedRecipeList } from "../components/VirtualizedRecipeList/VirtualizedRecipeList";
import { useRecipeSort } from "../context";
import { DEFAULT_RECIPE_SORT } from "../context/RecipeSortProvider/RecipeSortProvider";
import { useRecipeGridPageSize } from "../hooks";
import { useHydrated } from "../hooks/useHydrated";
import { useIdleImport } from "../hooks/useIdleImport";

const loadAddRecipes = () =>
  import("../components/Collections/AddRecipesSheet").then(
    (module) => module.AddRecipesSheet,
  );
const loadRecipeCollections = () =>
  import("../components/Collections/RecipeCollections").then(
    (module) => module.RecipeCollections,
  );

/** The cook's library: every recipe, or one collection. */
export default function Recipes() {
  const { collection } = useRouter().query;
  const name = typeof collection === "string" ? collection : "";
  return <Library key={name} collection={name || undefined} />;
}

const Library = ({ collection }: { collection?: string }) => {
  const { data: session, status } = useSession();

  const { sortOption, onSortOptionChange } = useRecipeSort();
  const selectedTags = collection ? [collection] : [];
  const [AddRecipes, requestAddRecipes] = useIdleImport(loadAddRecipes);
  const [isAdding, setIsAdding] = React.useState(false);
  const [RecipeCollections, requestCollections] = useIdleImport(
    loadRecipeCollections,
  );
  const [organizing, setOrganizing] = React.useState<Recipe>();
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

  // Reset to page 1 whenever the sort changes
  React.useEffect(() => {
    setCurrentPage(1);
  }, [sortOption]);

  const {
    data: answer,
    isPlaceholderData,
    error,
  } = useQuery({
    ...recipesPageQueryOptions({
      search: "",
      sort: sortOption,
      tags: selectedTags,
      page: currentPage,
      pageSize,
    }),
    enabled: measuredPageSize !== null,
    // Paging and sorting keep the current cards on screen until the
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
  // The device answers every page at once; the server's reply replaces it.
  const onDevice =
    !answer || isPlaceholderData
      ? recipesPageOnDevice(downloaded, {
          search: "",
          sort: sortOption,
          tags: selectedTags,
          page: currentPage,
          pageSize,
        })
      : undefined;
  const data = onDevice ?? answer;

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
    currentPage === 1 && !collection && sortOption === DEFAULT_RECIPE_SORT;
  React.useEffect(() => {
    if (answer && isFirstPage && !isPlaceholderData && session) {
      saveRecipesSnapshot(pageSize, answer.recipes);
    }
  }, [answer, isFirstPage, isPlaceholderData, session, pageSize]);

  // Rendering `null` while the session resolves left the server emitting an
  // empty document and the browser showing a blank screen for a whole auth
  // round trip. The page chrome does not depend on the session, so it paints
  // immediately and only the list waits.
  if (!isSessionLoading && !session) {
    return <Unauthorized />;
  }

  const isEmpty = data !== undefined && totalCount === 0;

  const addRecipes = (): void => {
    requestAddRecipes();
    setIsAdding(true);
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        {collection ? (
          <CollectionHeader
            name={collection}
            onAdd={isEmpty ? undefined : addRecipes}
          />
        ) : (
          <>
            <LibraryHeading current="/recipes" />
            <div className={styles.controls}>
              <RecipeSortDropdown
                value={sortOption}
                onValueChange={onSortOptionChange}
              />
            </div>
          </>
        )}
      </div>
      <div ref={listRef} {...recipeListMarker}>
        {openedHere && isListLoading && <RecipesEarlySlot />}
        <VirtualizedRecipeList
          recipes={recipes}
          totalCount={totalCount}
          currentPage={currentPage}
          pageSize={pageSize}
          isLoading={isListLoading}
          error={data ? null : error}
          onPageChange={setCurrentPage}
          onPageSizeChange={() => undefined}
          viewer={session?.user?.id}
          onOrganize={(recipe) => {
            requestCollections();
            setOrganizing(recipe);
          }}
          {...(isEmpty && {
            emptyStateMessage: collection
              ? "Nothing here yet"
              : "No recipes yet",
            emptyStateHint: collection
              ? "Pick from your recipes."
              : "Write one or import it with New recipe.",
            emptyStateAction: collection && (
              <Button
                startIcon={<PlusIcon size={14} weight="bold" />}
                onClick={addRecipes}
              >
                Add recipes
              </Button>
            ),
          })}
        />
      </div>
      {collection && isAdding && AddRecipes && (
        <AddRecipes name={collection} onClose={() => setIsAdding(false)} />
      )}
      {organizing && RecipeCollections && (
        <RecipeCollections
          recipe={organizing}
          onClose={() => setOrganizing(undefined)}
        />
      )}
    </div>
  );
};
