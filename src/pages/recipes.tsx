import * as React from "react";
import { CaretDownIcon } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { recipesPageQueryOptions } from "src/clientToServer/fetch/fetchAllRecipes";
import {
  recipesPageOnDevice,
  recipeTextsQueryOptions,
} from "src/clientToServer/fetch/recipeTexts";
import { collectionTitle } from "src/utils/collections";
import styles from "./recipes.module.css";
import { Unauthorized } from "../components";
import { Button } from "../components/Button";
import { RecipeSortDropdown } from "../components/RecipeSortDropdown";
import { PageTitle } from "../components/Typography";
import { recipeListMarker } from "../components/VirtualizedRecipeList/gridLayout";
import { RecipesEarlySlot } from "../components/VirtualizedRecipeList/RecipesEarlySlot";
import { saveRecipesSnapshot } from "../components/VirtualizedRecipeList/recipesSnapshot";
import { VirtualizedRecipeList } from "../components/VirtualizedRecipeList/VirtualizedRecipeList";
import { useRecipeSort } from "../context";
import { DEFAULT_RECIPE_SORT } from "../context/RecipeSortProvider/RecipeSortProvider";
import { useRecipeGridPageSize } from "../hooks";
import { useHydrated } from "../hooks/useHydrated";
import { useIdleImport } from "../hooks/useIdleImport";

const loadCollectionSheet = () =>
  import("../components/Collections/CollectionSheet").then(
    (module) => module.CollectionSheet,
  );
const loadCollectionPicker = () =>
  import("../components/Collections/CollectionPicker").then(
    (module) => module.CollectionPicker,
  );

/** The cook's library: every recipe, or one collection. */
export default function Recipes() {
  const { collection } = useRouter().query;
  const name = typeof collection === "string" ? collection : "";
  return <Library key={name} collection={name || undefined} />;
}

const Library = ({ collection }: { collection?: string }) => {
  const router = useRouter();
  const { data: session, status } = useSession();

  const { sortOption, onSortOptionChange } = useRecipeSort();
  const selectedTags = collection ? [collection] : [];
  const [CollectionSheet, requestSheet] = useIdleImport(loadCollectionSheet);
  const [CollectionPicker, requestPicker] = useIdleImport(loadCollectionPicker);
  const [isPickerOpen, setIsPickerOpen] = React.useState(false);
  // The collection being edited, or a new one.
  const [editing, setEditing] = React.useState<{ name?: string }>();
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
  const title = collection ? collectionTitle(collection) : "Your recipes";
  const edit = (name?: string): void => {
    requestSheet();
    setEditing({ name });
  };
  const open = (name?: string): void => {
    void router.push({
      pathname: "/recipes",
      query: name ? { collection: name } : {},
    });
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <div className={styles.heading}>
          <PageTitle as="h1" className={styles.title}>
            <span className={styles.plainTitle}>{title}</span>
            {/* Phones have no sidebar, so the title leads to the collections. */}
            <button
              type="button"
              className={styles.titleButton}
              aria-haspopup="dialog"
              onClick={() => {
                requestPicker();
                setIsPickerOpen(true);
              }}
            >
              {title}
              <CaretDownIcon size={16} weight="bold" aria-hidden="true" />
            </button>
          </PageTitle>
          {data && <span className={styles.count}>{totalCount}</span>}
        </div>
        <div className={styles.controls}>
          {collection && (
            <Button variant="ghost" onClick={() => edit(collection)}>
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
          currentPage={currentPage}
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
      {CollectionPicker && isPickerOpen && (
        <CollectionPicker
          open={collection}
          onClose={() => setIsPickerOpen(false)}
          onPick={(name) => {
            setIsPickerOpen(false);
            open(name);
          }}
          onNew={() => {
            setIsPickerOpen(false);
            edit();
          }}
        />
      )}
      {CollectionSheet && editing && (
        <CollectionSheet
          name={editing.name}
          onClose={() => setEditing(undefined)}
          onSaved={(name) => {
            setEditing(undefined);
            if (editing.name === undefined) {
              if (name) {
                open(name);
              }
            } else if (name !== editing.name) {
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
