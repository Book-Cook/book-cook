import * as React from "react";
import { PlusIcon } from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { useCollections } from "src/clientToServer/fetch/collections";
import { recipesPageQueryOptions } from "src/clientToServer/fetch/fetchAllRecipes";
import {
  isEveryRecipe,
  recipesPageOnDevice,
  recipeTextsQueryOptions,
} from "src/clientToServer/fetch/recipeTexts";
import type { Recipe } from "src/clientToServer/types";
import { usefulness } from "src/utils/collections";
import styles from "./recipes.module.css";
import { Unauthorized } from "../components";
import { Button } from "../components/Button";
import { TagMenu } from "../components/Collections/TagMenu";
import { RecipeSortDropdown } from "../components/RecipeSortDropdown";
import { TagRow } from "../components/TagRow/TagRow";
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

import type { ParsedUrlQuery } from "querystring";

/** More than one row holds. */
const SUGGESTED_TAGS = 20;

const loadAddRecipes = () =>
  import("../components/Collections/AddRecipesSheet").then(
    (module) => module.AddRecipesSheet,
  );
const loadRecipeCollections = () =>
  import("../components/Collections/RecipeCollections").then(
    (module) => module.RecipeCollections,
  );

/** `?tag=dinner&tag=quick`; links from before tags said `collection`. */
const tagsIn = ({ tag, collection }: ParsedUrlQuery): string[] =>
  [tag ?? collection ?? []].flat().filter(Boolean);

const hrefOf = (tags: string[]): string => {
  const query = new URLSearchParams(tags.map((tag) => ["tag", tag])).toString();
  return query ? `/recipes?${query}` : "/recipes";
};

/** Tags that would leave something in the list, the most useful first. */
const useTagChoices = (
  chosen: string[],
  recipes: Recipe[] | undefined,
): string[] | undefined => {
  const all = useCollections();
  if (!all) {
    return undefined;
  }
  const counts = new Map(all.map(({ name, count }) => [name, count]));
  if (chosen.length > 0 && isEveryRecipe(recipes)) {
    counts.clear();
    for (const { tags } of recipes) {
      if (chosen.every((tag) => tags?.includes(tag))) {
        tags?.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1));
      }
    }
  }
  return all
    .flatMap((tag) => {
      const count = counts.get(tag.name) ?? 0;
      // Within the tags chosen, as much as it is about those.
      const worth = usefulness(tag) * (count / Math.max(count, tag.count));
      return count > 0 ? [{ name: tag.name, worth }] : [];
    })
    .sort((a, b) => b.worth - a.worth || a.name.localeCompare(b.name))
    .map(({ name }) => name);
};

/** The cook's library: every recipe, or those with the tags chosen. */
export default function Recipes() {
  const { data: session, status } = useSession();

  const { sortOption, onSortOptionChange } = useRecipeSort();
  const selectedTags = tagsIn(useRouter().query);
  const onlyTag = selectedTags.length === 1 ? selectedTags[0] : undefined;
  const [AddRecipes, requestAddRecipes] = useIdleImport(loadAddRecipes);
  const [isAdding, setIsAdding] = React.useState(false);
  const [RecipeCollections, requestCollections] = useIdleImport(
    loadRecipeCollections,
  );
  const [organizing, setOrganizing] = React.useState<Recipe>();
  // A page belongs to the list it was turned in; any other starts at its first.
  const listKey = [sortOption, ...selectedTags].join("\n");
  const [turned, setTurned] = React.useState({ listKey, page: 1 });
  const currentPage = turned.listKey === listKey ? turned.page : 1;
  const setCurrentPage = (page: number): void => setTurned({ listKey, page });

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
    setTurned((old) => ({
      ...old,
      page: Math.floor(((old.page - 1) * previous) / measuredPageSize) + 1,
    }));
  }, [measuredPageSize]);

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
  const choices = useTagChoices(selectedTags, downloaded);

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
    selectedTags.length === 0 &&
    sortOption === DEFAULT_RECIPE_SORT;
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
        <PageTitle as="h1" className={styles.title}>
          Your recipes
        </PageTitle>
        <div className={styles.controls}>
          {onlyTag && (
            <TagMenu key={onlyTag} name={onlyTag} onAdd={addRecipes} />
          )}
          <RecipeSortDropdown
            value={sortOption}
            onValueChange={onSortOptionChange}
          />
        </div>
      </div>
      {(choices?.length !== 0 || selectedTags.length > 0) && (
        <TagRow
          chosen={selectedTags}
          suggested={choices?.slice(0, SUGGESTED_TAGS) ?? []}
          groups={choices && [{ tags: [...choices].sort() }]}
          hrefOf={hrefOf}
        />
      )}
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
            emptyStateMessage:
              selectedTags.length > 0 ? "Nothing here yet" : "No recipes yet",
            emptyStateHint: onlyTag
              ? "Pick from your recipes."
              : "Write one or import it with New recipe.",
            emptyStateAction: onlyTag && (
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
      {onlyTag && isAdding && AddRecipes && (
        <AddRecipes name={onlyTag} onClose={() => setIsAdding(false)} />
      )}
      {organizing && RecipeCollections && (
        <RecipeCollections
          recipe={organizing}
          onClose={() => setOrganizing(undefined)}
        />
      )}
    </div>
  );
}
