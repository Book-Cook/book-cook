/** What Community can be narrowed to, in the order shown. */
export const CATEGORIES = [
  "Dinner",
  "Breakfast",
  "Baking",
  "Dessert",
  "Quick",
  "Vegetarian",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** True of a dish of any kind, so it combines with one rather than replacing it. */
export const isNarrowing = (category: Category): boolean =>
  category === "Quick" || category === "Vegetarian";
