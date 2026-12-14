import * as React from "react";
import {
  MagnifyingGlassIcon,
  SortAscendingIcon,
  SortDescendingIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";

import discoverStyles from "./discover.module.css";
import { fetchPublicRecipes } from "../clientToServer/fetch/fetchPublicRecipes";
import { Button } from "../components/Button";
import {
  Dropdown,
  DropdownCaret,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
  DropdownValue,
} from "../components/Dropdown";
import { RecipeCard } from "../components/RecipeCard";
import { SearchBox } from "../components/SearchBox";
import { Text } from "../components/Text";
import { BodyText, PageTitle } from "../components/Typography";
import { useDiscoverFilters } from "../hooks/useDiscoverFilters";

export default function DiscoverPage() {
  const {
    search,
    setSearch,
    selectedTags,
    sortBy,
    setSortBy,
    sortDirection,
    setSortDirection,
    handleTagSelect,
    sortLabelMap,
    availableTags,
  } = useDiscoverFilters();

  const {
    data: recipesData,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["publicRecipes", search, selectedTags, sortBy, sortDirection],
    queryFn: () =>
      fetchPublicRecipes({
        search: search || undefined,
        tags: selectedTags.length > 0 ? selectedTags : undefined,
        sortProperty: sortBy,
        sortDirection,
        offset: 0,
        limit: 20,
      }),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const recipes = recipesData?.recipes ?? [];

  return (
    <div className={discoverStyles.pageContainer}>
      <div className={discoverStyles.header}>
        <PageTitle as="h1" className={discoverStyles.title}>
          Discover Recipes
        </PageTitle>
        <BodyText className={discoverStyles.count}>
          {recipes.length > 0
            ? `${recipes.length} recipes found${recipesData?.hasMore ? " (showing first 20)" : ""}`
            : "Find amazing recipes from the community"}
        </BodyText>

        <div className={discoverStyles.search}>
          <SearchBox
            placeholder="Search recipes, ingredients, or creators..."
            value={search}
            onChange={(_, value) => setSearch(value)}
            contentBefore={<MagnifyingGlassIcon size={16} />}
          />
        </div>

        <div className={discoverStyles.controls}>
          <Dropdown
            value={sortBy}
            onValueChange={(val) => setSortBy(val)}
            defaultValue="createdAt"
          >
            <DropdownTrigger fullWidth className={discoverStyles.sort}>
              <DropdownValue placeholder="Sort by">
                {sortLabelMap[sortBy]}
              </DropdownValue>
              <DropdownCaret />
            </DropdownTrigger>
            <DropdownContent>
              <DropdownItem value="createdAt">Newest</DropdownItem>
              <DropdownItem value="savedCount">Most Saved</DropdownItem>
              <DropdownItem value="viewCount">Most Viewed</DropdownItem>
              <DropdownItem value="title">Title</DropdownItem>
            </DropdownContent>
          </Dropdown>

          <Button
            variant="secondary"
            shape="square"
            icon={
              sortDirection === "desc" ? (
                <SortDescendingIcon />
              ) : (
                <SortAscendingIcon />
              )
            }
            aria-label={
              sortDirection === "desc" ? "Sort descending" : "Sort ascending"
            }
            title={
              sortDirection === "desc" ? "Sort descending" : "Sort ascending"
            }
            onClick={() =>
              setSortDirection((prev) => (prev === "desc" ? "asc" : "desc"))
            }
          />
        </div>
      </div>

      {availableTags.length > 0 && (
        <div
          className={discoverStyles.tagRow}
          role="group"
          aria-label="Filter by tags"
        >
          {availableTags.slice(0, 8).map((tag) => {
            const selected = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={selected}
                className={discoverStyles.tagChip}
                onClick={() => handleTagSelect(tag)}
              >
                {tag}
              </button>
            );
          })}
        </div>
      )}
      {isLoading ? (
        <div className={discoverStyles.emptyState}>
          <Text>Loading recipes...</Text>
        </div>
      ) : error ? (
        <div className={discoverStyles.emptyState}>
          <Text>Failed to load recipes. Please try again.</Text>
        </div>
      ) : recipes.length === 0 ? (
        <div className={discoverStyles.emptyState}>
          <Text>No recipes found. Try adjusting your search or filters.</Text>
        </div>
      ) : (
        <div className={discoverStyles.grid}>
          {recipes.map((recipe) => (
            <div
              key={recipe._id}
              className={discoverStyles.cardWrapper}
            >
              <RecipeCard recipe={recipe} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
