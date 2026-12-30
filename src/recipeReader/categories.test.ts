import { shelfFor } from "./categories";

const recipe = (title: string, ingredients: string[], step = "Mix.") => ({
  title,
  data: `## Ingredients\n${ingredients.map((line) => `- ${line}`).join("\n")}\n\n## Instructions\n1. ${step}`,
});
const categoriesOf = (...args: Parameters<typeof recipe>) =>
  shelfFor(recipe(...args)).categories;

describe("shelfFor", () => {
  it.each([
    [
      "Udon stir fry",
      ["200g udon noodles", "2 carrots"],
      "Fry for 10 minutes.",
      ["Dinner", "Quick", "Vegetarian"],
    ],
    [
      "Lemon chicken",
      ["2 chicken breasts", "1 lemon"],
      "Bake for 45 minutes.",
      ["Dinner"],
    ],
    [
      "Banana pancakes",
      ["2 bananas", "2 eggs"],
      "Cook for 5 minutes.",
      ["Breakfast", "Quick", "Vegetarian"],
    ],
    [
      "Chocolate chip cookies",
      ["200g flour", "100g butter"],
      "Bake for 12 minutes, then chill.",
      ["Baking", "Dessert", "Vegetarian"],
    ],
    ["Crab cakes", ["200g crab", "1 egg"], "Fry for 40 minutes.", ["Dinner"]],
  ])("files %s", (title, ingredients, step, expected) => {
    expect(categoriesOf(title, ingredients, step)).toEqual(expected);
  });

  it.each([
    ["fish sauce", ["1 tbsp fish sauce", "1 cucumber"]],
    ["plain stock", ["1 cup stock", "1 onion"]],
    ["gelatin", ["1 tsp gelatin", "1 cup milk"]],
    ["something unknown", ["1 cup zorblax", "1 onion"]],
    ["tofu beside pork", ["1 block tofu", "200g ground pork"]],
  ])("never calls %s vegetarian", (_, ingredients) => {
    expect(categoriesOf("Soup", ingredients)).not.toContain("Vegetarian");
  });

  it.each([
    ["tofu", ["1 block firm tofu", "1 onion"]],
    ["vegetable stock", ["1 cup vegetable stock", "1 onion"]],
  ])("calls %s vegetarian", (_, ingredients) => {
    expect(categoriesOf("Soup", ingredients)).toContain("Vegetarian");
  });
});
