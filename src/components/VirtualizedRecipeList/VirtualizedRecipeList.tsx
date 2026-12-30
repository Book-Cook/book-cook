import * as React from "react";
import { clsx } from "clsx";

import { recipeGridStyle } from "./gridLayout";
import styles from "./VirtualizedRecipeList.module.css";
import { PaginationControls } from "../PaginationControls/PaginationControls";
import { RecipeCard } from "../RecipeCard";
import { Spinner } from "../Spinner";
import { Text } from "../Text";

import type { Recipe } from "../../clientToServer/types";

export interface VirtualizedRecipeListProps {
  recipes: Recipe[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  isLoading?: boolean;
  error?: Error | null;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  emptyStateMessage?: string;
  emptyStateHint?: string;
  emptyStateAction?: React.ReactNode;
  loadingMessage?: string;
  /** Other cooks' recipes, which open in Community. */
  shared?: boolean;
  viewer?: string;
  /** Offered on the viewer's own recipes, to choose their collections. */
  onOrganize?: (recipe: Recipe) => void;
  /** Offered on shared recipes, to put them in the library. */
  onAdd?: (recipe: Recipe) => void;
}

export const VirtualizedRecipeList: React.FC<VirtualizedRecipeListProps> = ({
  recipes,
  totalCount,
  currentPage,
  pageSize,
  isLoading = false,
  error = null,
  onPageChange,
  onPageSizeChange: _onPageSizeChange,
  emptyStateMessage = "No recipes found.",
  emptyStateHint = "Try another search.",
  emptyStateAction,
  loadingMessage = "Loading recipes...",
  shared,
  viewer,
  onOrganize,
  onAdd,
}) => {
  const totalPages = Math.ceil(totalCount / pageSize);

  if (isLoading) {
    return (
      <div className={styles.loadingState}>
        <Spinner size="large" />
        <Text size={300}>{loadingMessage}</Text>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.errorState}>
        <Text size={400} weight="semibold">
          Something went wrong
        </Text>
        <Text size={300}>
          {error.message || "Failed to load recipes. Please try again."}
        </Text>
      </div>
    );
  }

  if (!recipes.length && totalCount === 0) {
    return (
      <div className={styles.emptyState}>
        <Text size={400} weight="semibold">
          {emptyStateMessage}
        </Text>
        <Text size={300}>{emptyStateHint}</Text>
        {emptyStateAction && (
          <div className={styles.emptyAction}>{emptyStateAction}</div>
        )}
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.grid} style={recipeGridStyle}>
        {recipes.map((recipe, index) => (
          <div
            key={recipe._id}
            className={clsx(
              styles.cardWrapper,
              shared && styles.offscreenSkipped,
            )}
          >
            <RecipeCard
              recipe={recipe}
              priority={index < 4}
              shared={shared}
              onAdd={onAdd}
              onOrganize={
                viewer && recipe.owner === viewer ? onOrganize : undefined
              }
            />
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <PaginationControls
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
};
