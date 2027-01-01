import type { Recipe } from "src/clientToServer/types";
import { readRecipeText } from "src/recipeReader";

/** As compared: "Jalapeño" is found by "jalapeno". */
const fold = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

type Folded = { title: string; data: string; lines?: [string, string][] };

/** Kept per recipe as downloaded, as every letter typed needs it again. */
const folded = new WeakMap<Recipe, Folded>();
const foldedOf = (recipe: Recipe): Folded => {
  const known = folded.get(recipe);
  if (known) {
    return known;
  }
  const made = {
    title: fold(recipe.title ?? ""),
    data: fold(recipe.data ?? ""),
  };
  folded.set(recipe, made);
  return made;
};

/** Each ingredient, as compared and as written. */
const ingredientsOf = (recipe: Recipe): [string, string][] =>
  (foldedOf(recipe).lines ??= readRecipeText(recipe.data ?? "").ingredients.map(
    ({ text }) => [fold(text), text],
  ));

const READ_AT_ONCE = 5;

/**
 * Reads the recipes a few at a time, so that no letter typed waits for all of
 * them. Returns what stops it.
 */
export const readAhead = (recipes: Recipe[]): (() => void) => {
  let at = 0;
  let timer: ReturnType<typeof setTimeout>;
  const readSome = (): void => {
    recipes.slice(at, at + READ_AT_ONCE).forEach(ingredientsOf);
    at += READ_AT_ONCE;
    if (at < recipes.length) {
      timer = setTimeout(readSome);
    }
  };
  timer = setTimeout(readSome);
  return () => clearTimeout(timer);
};

/** Whether a word in the text starts so: "ice" is not in "rice". */
const hasStart = (text: string, start: string): boolean => {
  let at = text.indexOf(start);
  while (at > 0 && /[\p{L}\p{N}]/u.test(text[at - 1])) {
    at = text.indexOf(start, at + 1);
  }
  return at !== -1;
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

export type Match = {
  recipe: Recipe;
  /** The ingredient it was found by, when not by its name. */
  ingredient?: string;
};

/**
 * The recipes with every word in their title or ingredients, in the order
 * given. Names that start with what was typed come first, then those with a
 * word that does, then the rest, then those only using it.
 */
export const searchOwn = (recipes: Recipe[], query: string): Match[] => {
  const typed = fold(query.trim());
  const words = typed.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  const ranks: Match[][] = [[], [], [], []];
  for (const recipe of recipes) {
    const { title, data } = foldedOf(recipe);
    if (title.startsWith(typed)) {
      ranks[0].push({ recipe });
      continue;
    }
    const rest = words.filter((word) => !hasStart(title, word));
    if (rest.length === 0) {
      ranks[1].push({ recipe });
      continue;
    }
    // One letter starts something in every recipe.
    if (typed.length < 2) {
      continue;
    }
    if (rest.every((word) => title.includes(word))) {
      ranks[2].push({ recipe });
      continue;
    }
    // Reading the recipe is the slow part, so only when it could match.
    if (!rest.every((word) => data.includes(word))) {
      continue;
    }
    const lines = ingredientsOf(recipe);
    const found = rest.map((word) =>
      lines.find(([line]) => hasStart(line, word)),
    );
    if (found.every((line) => line !== undefined)) {
      ranks[3].push({ recipe, ingredient: found[0]?.[1] });
    }
  }
  return ranks.flat();
};
