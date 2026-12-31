import { shelfFor } from "./categories";

const recipe = (title: string, ingredients: string[], step = "Mix.") => ({
  title,
  data: `## Ingredients\n${ingredients.map((line) => `- ${line}`).join("\n")}\n\n## Instructions\n1. ${step}`,
});
const tagsOf = (...args: Parameters<typeof recipe>) =>
  shelfFor(recipe(...args)).tags;

describe("shelfFor", () => {
  it.each([
    [
      "Udon stir fry",
      ["200g udon noodles", "2 carrots"],
      "Fry for 10 minutes.",
      ["dinner", "japanese", "noodles", "quick", "vegetarian"],
    ],
    [
      "Lemon chicken",
      ["2 chicken breasts", "1 lemon"],
      "Bake for 45 minutes.",
      ["dinner", "chicken"],
    ],
    [
      "Banana pancakes",
      ["2 bananas", "2 eggs"],
      "Cook for 5 minutes.",
      ["breakfast", "quick", "vegetarian"],
    ],
    [
      "Chocolate chip cookies",
      ["200g flour", "100g butter"],
      "Bake for 12 minutes, then chill.",
      ["dessert", "chocolate", "cookies", "vegetarian", "baking"],
    ],
    [
      "Crab cakes",
      ["200g crab", "1 egg"],
      "Fry for 40 minutes.",
      ["dinner", "seafood"],
    ],
  ])("files %s", (title, ingredients, step, expected) => {
    expect(tagsOf(title, ingredients, step)).toEqual(expected);
  });

  it.each([
    ["fish sauce", ["1 tbsp fish sauce", "1 cucumber"]],
    ["plain stock", ["1 cup stock", "1 onion"]],
    ["gelatin", ["1 tsp gelatin", "1 cup milk"]],
    ["something unknown", ["1 cup zorblax", "1 onion"]],
    ["tofu beside pork", ["1 block tofu", "200g ground pork"]],
  ])("never calls %s vegetarian", (_, ingredients) => {
    expect(tagsOf("Soup", ingredients)).not.toContain("vegetarian");
  });

  it.each([
    ["tofu", ["1 block firm tofu", "1 onion"]],
    ["vegetable stock", ["1 cup vegetable stock", "1 onion"]],
  ])("calls %s vegetarian", (_, ingredients) => {
    expect(tagsOf("Soup", ingredients)).toContain("vegetarian");
  });

  it.each([
    ["Turkey burgers", ["500g ground turkey"], ["turkey", "burgers"], ["beef"]],
    [
      "Spaghetti carbonara",
      ["100g pancetta"],
      ["italian", "pork", "pasta"],
      [],
    ],
    ["French toast", ["2 eggs"], ["breakfast"], ["french"]],
    ["Chilli oil noodles", ["200g noodles"], ["noodles"], ["stew"]],
    ["Banana bread", ["200g flour"], ["cakes", "baking"], ["bread"]],
    ["Vegan chicken curry", ["1 block tofu"], ["vegan", "curry"], ["chicken"]],
  ])("tags %s by what it is", (title, ingredients, has, hasNot) => {
    const tags = tagsOf(title, ingredients);
    expect(tags).toEqual(expect.arrayContaining(has));
    hasNot.forEach((tag) => expect(tags).not.toContain(tag));
  });

  it("offers a cook's own tags as names, but not praise or known ones", () => {
    const { dishes } = shelfFor({
      title: "Lentil dal",
      tags: ["christmas", "yummy", "dinner", "a,b"],
    });
    expect(dishes.map(({ name }) => name)).toEqual([
      "christmas",
      "dal",
      "lentil dal",
    ]);
  });
});
