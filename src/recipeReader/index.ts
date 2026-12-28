/**
 * The one place that understands recipe text: what is an ingredient, how much
 * of it, and which steps use it. Import it from here, never from its files.
 */
export { foodsIn } from "./foods";
export type { Food } from "./foods";
export { ingredientAt } from "./quantity";
export { partAt, readRecipeText } from "./readRecipeText";
export { tidyRecipeText } from "./tidyRecipeText";
export type { TidyRecipe } from "./tidyRecipeText";
export type {
  ParsedIngredient,
  ParsedRecipe,
  ParsedStep,
  StepPart,
} from "./readRecipeText";
