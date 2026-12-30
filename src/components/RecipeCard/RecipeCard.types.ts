import type { Recipe } from "../../clientToServer/types/recipes.types";

export type RecipeCardProps = {
  /**
   * The recipe data to render.
   */
  recipe?: Recipe | null;

  /**
   * Callback when the card is clicked. Receives the recipe object.
   */
  onClick?: (recipe: Recipe) => void;

  /**
   * Optional className to add to the card root.
   */
  className?: string;

  /**
   * Whether to show meta information (date or creator).
   * @default true
   */
  showMeta?: boolean;

  /**
   * Whether the card is in a loading skeleton state.
   * @default false
   */
  isLoading?: boolean;

  /**
   * Pass true for the first few visible cards to eagerly load their images (LCP).
   * @default false
   */
  priority?: boolean;

  /**
   * Another cook's recipe, which opens in Community.
   * @default false
   */
  shared?: boolean;

  /** Adds a button for choosing the recipe's collections. */
  onOrganize?: (recipe: Recipe) => void;

  /** Adds a button for putting a shared recipe in the library. */
  onAdd?: (recipe: Recipe) => void;
};
