import type { Recipe } from "src/clientToServer/types";
import { readRecipeText } from "src/recipeReader";

/** Ingredient lines, read once per recipe as downloaded. */
const ingredients = new WeakMap<Recipe, string>();
const ingredientsOf = (recipe: Recipe): string => {
  const known = ingredients.get(recipe);
  if (known !== undefined) {
    return known;
  }
  const text = readRecipeText(recipe.data ?? "")
    .ingredients.map((one) => one.text)
    .join("\n")
    .toLowerCase();
  ingredients.set(recipe, text);
  return text;
};

/** The shared recipe it was saved from, or itself. */
const originOf = ({ _id, copiedFrom }: Recipe): string => copiedFrom?.id ?? _id;

/**
 * Each dish once. People who share their recipes may both have saved one, or
 * one may have saved the other's; the viewer's own is kept. A copy that was
 * renamed is a dish of its own.
 */
export const eachOnce = (recipes: Recipe[], viewer?: string): Recipe[] => {
  const kept = new Map<string, Recipe>();
  for (const recipe of recipes) {
    const key = `${originOf(recipe)} ${(recipe.title ?? "").trim().toLowerCase()}`;
    const other = kept.get(key);
    if (!other || (recipe.owner === viewer && other.owner !== viewer)) {
      kept.set(key, recipe);
    }
  }
  return [...kept.values()];
};

/** Ids of all that are in the library, or that something in it was saved from. */
export const knownIds = (recipes: Recipe[]): Set<string> =>
  new Set(recipes.flatMap((recipe) => [recipe._id, originOf(recipe)]));

/**
 * The recipes with every word in their title or ingredients, those named so
 * first. With nothing typed, all of them, newest first.
 */
export const searchOwn = (recipes: Recipe[], query: string): Recipe[] => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const byDate = [...recipes].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt)),
  );
  if (words.length === 0) {
    return byDate;
  }
  const named: Recipe[] = [];
  const using: Recipe[] = [];
  for (const recipe of byDate) {
    const title = (recipe.title ?? "").toLowerCase();
    const rest = words.filter((word) => !title.includes(word));
    if (rest.length === 0) {
      named.push(recipe);
      continue;
    }
    // Reading the recipe is the slow part, so only when it could match.
    const data = (recipe.data ?? "").toLowerCase();
    if (
      rest.every((word) => data.includes(word)) &&
      rest.every((word) => ingredientsOf(recipe).includes(word))
    ) {
      using.push(recipe);
    }
  }
  return [...named, ...using];
};
