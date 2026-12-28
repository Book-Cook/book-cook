import { tidyRecipeText } from "./tidyRecipeText";

describe("tidyRecipeText", () => {
  it("writes a copied web recipe as lists, without the website around it", () => {
    const copied = [
      "Garlic Shrimp",
      "Prep:5 minutes mins",
      "Serves:6 people",
      "Print",
      "Ingredients",
      "1 lb shrimp",
      "Kosher salt",
      "For the sauce:",
      "4 tbsp butter",
      "Instructions",
      "Melt the butter.",
      "Cook the shrimp for 5 minutes.",
      "Notes",
      "Keeps for 2 days.",
    ].join("\n");

    expect(tidyRecipeText(copied)?.markdown.split("\n\n")).toEqual([
      "Garlic Shrimp",
      "Prep: 5 minutes · Serves: 6 people",
      "# Ingredients",
      "- 1 lb shrimp\n- Kosher salt",
      "## For the sauce",
      "- 4 tbsp butter",
      "# Steps",
      "1. Melt the butter.\n2. Cook the shrimp for 5 minutes.",
      "# Notes",
      "Keeps for 2 days.",
    ]);
  });

  it("splits a recipe written as one text message", () => {
    expect(
      tidyRecipeText(
        "shrimp pasta: 1 lb shrimp, 3 cloves garlic, minced, salt and 8 oz pasta. Boil the pasta. Cook the shrimp.",
      )?.markdown,
    ).toContain(
      "- 1 lb shrimp\n- 3 cloves garlic, minced\n- salt\n- 8 oz pasta",
    );
  });

  it.each([
    ["the line on top", ["Garlic Shrimp"], "Garlic Shrimp"],
    [
      "the name below a site's",
      ["Love and Lemons", "Garlic Shrimp Bake", "This shrimp bake is quick."],
      "Garlic Shrimp Bake",
    ],
    ["nothing when only an author is left", ["By Suzy Karadsheh"], undefined],
    [
      "a lone line the recipe never repeats",
      ["Pad Thai", "Serves 4"],
      "Pad Thai",
    ],
    ["a lone counted name", ["7 Layer Dip"], "7 Layer Dip"],
    ["bold italics", ["***Pad Thai***"], "Pad Thai"],
    [
      "nothing between two likely names",
      ["Shrimp House", "Shrimp Supper"],
      undefined,
    ],
    ["a lone heading", ["# Garlic Shrimp", "## Ingredients"], "Garlic Shrimp"],
    ["a bold line", ["**Garlic Shrimp**", "*Serves: 4*"], "Garlic Shrimp"],
    [
      "a heading below an AI chat's greeting",
      ["Sure! Here's a recipe:", "---", "## 🍤 Garlic Shrimp", "**So good**"],
      "Garlic Shrimp",
    ],
    ["a counted name", ["**3 Ingredient Shrimp**"], "3 Ingredient Shrimp"],
    [
      "nothing between a plain line and a bold one",
      ["Shrimp House", "**Shrimp Supper**"],
      undefined,
    ],
  ])("names the recipe after %s", (_description, top, name) => {
    const text = [
      ...top,
      "Ingredients",
      "1 lb shrimp",
      "4 tbsp butter",
      "Instructions",
      "Melt the butter.",
      "Cook the shrimp for 5 minutes.",
    ].join("\n");
    const named = tidyRecipeText(text)?.named;
    expect(named?.name).toBe(name);
    expect(named?.markdown ?? "").not.toContain("Garlic Shrimp");
  });

  it.each([
    ["a letter", "Dear Sam, we met 3 people, 2 dogs, 4 cats. It was fun."],
    ["a single step", "Add 1 cup flour, 2 eggs, 3 tbsp butter and mix."],
    [
      "text with its own headings",
      "## Dough\n1 cup flour\n2 eggs\n## Method\nMix the dough.",
    ],
  ])("leaves %s alone", (_description, text) => {
    expect(tidyRecipeText(text)).toBeNull();
  });
});
