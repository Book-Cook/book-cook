import type { Recipe, RecipeEditHandlers } from "../RecipeView.types";

export type RecipeHeaderProps = RecipeEditHandlers & {
  recipe: Recipe;
  /** Covers upload against a saved recipe, so a draft has none yet. */
  recipeId: string | null;
  /** Enter in the title moves on to the recipe body, as in Notion. */
  onTitleSubmit: () => void;
  onCook?: () => void;
  onPlan?: () => void;
};
