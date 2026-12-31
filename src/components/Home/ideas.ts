import type { Recipe } from "src/clientToServer/types";

const MEAL = /^(dinner|lunch)$/i;

/** The same all day for each recipe, and in no order from one to the next. */
const luckOf = (id: string, date: string): number => {
  let hash = 2166136261;
  for (const letter of `${date}${id}`) {
    hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  }
  return hash >>> 0;
};

/**
 * The cook's own recipes to suggest today, best looking first: those with a
 * photo, and meals before cakes and drinks.
 */
export const ideasFor = (
  recipes: Recipe[],
  date: string,
  planned: Set<string>,
): Recipe[] => {
  const pictured = recipes.filter(
    ({ _id, imageURL }) => imageURL && !planned.has(_id),
  );
  const meals = pictured.filter(({ tags }) =>
    tags?.some((tag) => MEAL.test(tag)),
  );
  return (meals.length > 0 ? meals : pictured)
    .map((recipe) => ({ recipe, luck: luckOf(recipe._id, date) }))
    .sort((a, b) => a.luck - b.luck)
    .map(({ recipe }) => recipe);
};
