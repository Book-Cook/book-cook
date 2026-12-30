import type { Ref } from "react";

import type { Recipe, RecipeEditHandlers } from "../RecipeView.types";

import type { TakeRecipeName } from "../../TextEditor/TextEditor.types";

export type RecipeHeaderHandle = {
  takeRecipeName: TakeRecipeName;
};

export type RecipeHeaderProps = RecipeEditHandlers & {
  recipe: Recipe;
  /** Covers upload against a saved recipe, so a draft has none yet. */
  recipeId: string | null;
  /** Whether it can go in collections; only its owner's call. */
  canFile?: boolean;
  /** Enter in the title moves on to the recipe body, as in Notion. */
  onTitleSubmit: () => void;
  /** Offers text pasted into the title to the body; true if it took it. */
  onRecipePaste: (clipboard: DataTransfer) => boolean;
  ref?: Ref<RecipeHeaderHandle>;
  onCook?: () => void;
  onPlan?: () => void;
};
