import { findDurations } from "./durations";
import { ingredientAt, scaleLine, splitAmount } from "./quantity";
import { partAt, readRecipeText } from "./readRecipeText";
import { beefBolognese } from "../mocks/data/recipes/beefBolognese";

const stepIngredients = (markdown: string, step: number) => {
  const recipe = readRecipeText(markdown);
  return recipe.steps[step].ingredients.map((i) => recipe.ingredients[i].text);
};

describe("readRecipeText", () => {
  it("reads only the recipe from text copied off a recipe site", () => {
    const recipe = readRecipeText(
      [
        "Weeknight Noodles",
        "4.93 from 156 votes",
        "Print Rate Pin Save",
        "Prep: 10 minutes mins",
        "Servings8 people",
        "Protein: 4",
        "Cook Mode Prevent your screen from going dark",
        "Ingredients",
        "US CustomaryMetric",
        "1x2x3x",
        "1/2 tsp salt",
        "Soy sauce",
        "100g / 1 stick butter",
        "optional: 1 tbsp honey",
        "For the Topping",
        "2 eggs",
        "GARNISH",
        "1 lime",
        "For serving:",
        "Jasmine rice",
        "Instructions",
        "▢",
        "Melt the butter.",
        "Nutrition Facts",
        "Sodium",
        "mg",
      ].join("\n"),
    );

    expect(recipe.ingredients).toEqual([
      { text: "1/2 tsp salt", group: undefined },
      { text: "Soy sauce", group: undefined },
      { text: "100g / 1 stick butter", group: undefined },
      { text: "1 tbsp honey, optional", group: undefined },
      { text: "2 eggs", group: "For the Topping" },
      { text: "1 lime", group: "GARNISH" },
      { text: "Jasmine rice", group: "For serving" },
    ]);
    expect(recipe.steps.map(({ text }) => text)).toEqual(["Melt the butter."]);
    expect(ingredientAt("100g / 1 stick butter", 2)).toEqual({
      amount: "200g",
      alt: "2 sticks",
      rest: "butter",
    });
  });

  it("knows a title from an ingredient by the tick boxes beside it", () => {
    const recipe = readRecipeText(
      "Ingredients\n▢\n2 cups rice\nCaramelized Onions\n▢\nOil\n▢\n3 onions",
    );

    expect(recipe.ingredients).toEqual([
      { text: "2 cups rice", group: undefined },
      { text: "Oil", group: "Caramelized Onions" },
      { text: "3 onions", group: "Caramelized Onions" },
    ]);
  });

  it("reads ingredients, steps and notes from a recipe's headings", () => {
    const recipe = readRecipeText(beefBolognese.data);

    expect(recipe.ingredients).toHaveLength(15);
    expect(recipe.steps).toHaveLength(11);
    expect(recipe.steps[0].text).toMatch(/^Cook pancetta/);
    expect(recipe.notes).toEqual([
      expect.objectContaining({ heading: "Notes", lines: expect.any(Array) }),
    ]);
  });

  it("links each step to the ingredients it uses", () => {
    const markdown = beefBolognese.data;

    expect(stepIngredients(markdown, 1)).toEqual([
      "1 large onion, finely chopped",
      "2 carrots, finely diced",
      "2 celery stalks, finely diced",
    ]);
    // "beef" is ground beef's name, so beef stock is not pulled in with it.
    expect(stepIngredients(markdown, 3)).toEqual([
      "500g ground beef (80/20 blend)",
    ]);
    expect(stepIngredients(markdown, 5)).toEqual([
      "800g canned San Marzano tomatoes, crushed",
      "2 bay leaves",
      "1 tsp dried oregano",
    ]);
    expect(stepIngredients(markdown, 10)).toEqual([
      "Parmesan cheese for serving",
    ]);
  });

  it("leaves an ambiguous mention unlinked rather than guess", () => {
    const markdown = [
      "# Ingredients",
      "- 2 tbsp olive oil",
      "- 1 tsp sesame oil",
      "# Steps",
      "1. Heat the oil.",
      "2. Finish with the sesame oil.",
    ].join("\n");

    expect(stepIngredients(markdown, 0)).toEqual([]);
    expect(stepIngredients(markdown, 1)).toEqual(["1 tsp sesame oil"]);
  });

  it("does not read a describing word as an ingredient", () => {
    const markdown =
      "# Ingredients\n- ¾ cup brown sugar\n# Steps\n1. Bake until golden brown";

    expect(stepIngredients(markdown, 0)).toEqual([]);
  });

  it("reads a recipe pasted without headings or lists", () => {
    const recipe = readRecipeText(
      [
        "2,200g Yukon Gold potatoes",
        "4,000g water + 48g kosher salt",
        "550g whole milk",
        "",
        "Simmer: Cold-start potatoes in salted water 25–35 min.",
        "Peel & Steep: Drain, peel, then simmer skins in 550g milk.",
      ].join("\n"),
    );

    expect(recipe.ingredients.map(({ text }) => text)).toEqual([
      "2,200g Yukon Gold potatoes",
      "4,000g water",
      "48g kosher salt",
      "550g whole milk",
    ]);
    expect(recipe.steps.map(({ title }) => title)).toEqual([
      "Simmer",
      "Peel & Steep",
    ]);
  });

  it("reads bold headings, amounts written last and glued step labels", () => {
    const recipe = readRecipeText(
      [
        "### Formula & Ingredients",
        "**Yield: 2 servings**",
        "",
        "**Spruce Tip Sorbet:**",
        "- Water: 250g",
        "- Dark chocolate: 200g (70% cocoa)",
        "- Salt: Pinch",
        "",
        "**Method**",
        "",
        "**a. Prepare Dry Ingredients:**",
        "",
        "**Step 1**In a bowl, whisk together:",
        "- 250g water",
        "",
        "**Step 2**Freeze until firm.",
      ].join("\n"),
    );

    expect(recipe.ingredients).toEqual([
      { text: "250g Water", group: "Spruce Tip Sorbet" },
      { text: "200g Dark chocolate (70% cocoa)", group: "Spruce Tip Sorbet" },
      { text: "Salt: Pinch", group: "Spruce Tip Sorbet" },
    ]);
    expect(recipe.steps.map(({ text, details }) => [text, details])).toEqual([
      ["In a bowl, whisk together", ["250g water"]],
      ["Freeze until firm.", []],
    ]);
  });

  it("keeps the groups of an imported recipe", () => {
    const recipe = readRecipeText(
      [
        "Serves 4 · 1 hr",
        "# Ingredients",
        "For the sauce:",
        "- 2 tbsp soy sauce",
        "# Steps",
        "## Sauce",
        "1. Mix the soy sauce.",
        "## To serve",
        "1. Serve hot.",
        "## Notes",
        "- Keeps for 2 days.",
      ].join("\n"),
    );

    expect(recipe.ingredients).toEqual([
      { text: "2 tbsp soy sauce", group: "For the sauce" },
    ]);
    expect(recipe.steps.map(({ text, group }) => [group, text])).toEqual([
      ["Sauce", "Mix the soy sauce."],
      ["To serve", "Serve hot."],
    ]);
    expect(recipe.notes).toEqual([
      { heading: "Notes", lines: ["Keeps for 2 days."] },
    ]);
  });

  it("puts sub-points under their step", () => {
    const recipe = readRecipeText(
      "## Method\n1. Make the dough\n    - Knead 10 minutes\n2. Bake",
    );

    expect(recipe.steps).toHaveLength(2);
    expect(recipe.steps[0].details).toEqual(["Knead 10 minutes"]);
  });

  it("reads a document without headings as numbered steps after bullets", () => {
    const recipe = readRecipeText(
      "- 2 eggs\n- 1 cup milk\n\n1. Whisk the eggs\n2. Add milk",
    );

    expect(recipe.ingredients.map(({ text }) => text)).toEqual([
      "2 eggs",
      "1 cup milk",
    ]);
    expect(recipe.steps.map(({ ingredients }) => ingredients)).toEqual([
      [0],
      [1],
    ]);
  });

  it("marks times inside a step's text", () => {
    const [step] = readRecipeText(
      "# Steps\n1. Simmer for 2-3 hours, stirring",
    ).steps;

    expect(step.parts).toEqual([
      { kind: "text", text: "Simmer for " },
      expect.objectContaining({ kind: "time", text: "2-3 hours" }),
      { kind: "text", text: ", stirring" },
    ]);
  });
});

describe("partAt", () => {
  const doubled = (step: string) => {
    const [{ parts }] = readRecipeText(
      `## Ingredients\n\n- 4 eggs\n- 500g flour\n- 200ml milk\n\n## Steps\n\n1. ${step}`,
    ).steps;
    return parts.map((part) => partAt(part, 2)).join("");
  };

  it.each([
    ["Whisk 1 egg into 200g flour", "Whisk 2 eggs into 400g flour"],
    ["Add 1 and 1/2 cups milk", "Add 3 cups milk"],
    ["Pour in 500 to 600g flour", "Pour in 1–1.2kg flour"],
    ["Prepare 2 x 120g loins", "Prepare 4 x 120g loins"],
    [
      "Fry in 2 tbsp oil for 3 min on each side",
      "Fry in 4 tbsp oil for 3 min on each side",
    ],
  ])("scales %s", (step, expected) => {
    expect(doubled(step)).toBe(expected);
  });

  it.each([
    "Bake at 200 C for 20 minutes in a 20 cm tin",
    "Divide the dough into 40g balls",
    "Pour ¼ cup batter per pancake",
    "Add the milk 2 tbsp at a time",
    "Open a 400g tin of tomatoes",
  ])("leaves %s as written", (step) => {
    expect(doubled(step)).toBe(step);
  });
});

describe("findDurations", () => {
  it.each([
    ["Cook until crispy (5 minutes)", 300, undefined],
    ["Cook until softened (8-10 minutes)", 480, 600],
    ["Bake 1 hour 30 minutes", 5400, undefined],
    ["Roast for 1 hr and 15 mins", 4500, undefined],
    ["Rest for a minute", 60, undefined],
    ["Leave for half an hour", 1800, undefined],
    ["Give it a 10-minute rest", 600, undefined],
    ["Steam 1½ hours", 5400, undefined],
    ["Boil 8 to 10 min", 480, 600],
  ])("reads %s", (text, seconds, maxSeconds) => {
    expect(findDurations(text)).toEqual([
      expect.objectContaining({ seconds, maxSeconds }),
    ]);
  });

  it("ignores numbers that are not times", () => {
    expect(findDurations("Heat oven to 200°C and add 2 cups of stock")).toEqual(
      [],
    );
  });
});

describe("scaleLine", () => {
  it.each([
    ["1½ cups flour", 2, "3 cups flour"],
    ["500g beef mince", 2, "1kg beef mince"],
    ["750 ml stock", 3, "2.25 L stock"],
    ["600g potatoes", 0.5, "300g potatoes"],
    ["1 cup milk", 2, "2 cups milk"],
    ["2 cups stock", 0.5, "1 cup stock"],
    ["1/2 tsp salt", 0.5, "¼ tsp salt"],
    ["500g ground beef", 1.5, "750g ground beef"],
    ["3 eggs", 0.5, "1½ eggs"],
    ["2-3 cloves garlic", 2, "4–6 cloves garlic"],
    ["Salt to taste", 2, "Salt to taste"],
    ["500g 00 flour", 2, "1kg 00 flour"],
    ["~2.5g instant yeast", 2, "~5g instant yeast"],
    ["about 2 cups stock", 0.5, "about 1 cup stock"],
    ["10g (2 tsp) fine sea salt", 2, "20g (2 tsp) fine sea salt"],
    [
      "70% dark chocolate after a 2-day rest",
      2,
      "70% dark chocolate after a 2-day rest",
    ],
  ])("scales %s by %d", (line, factor, scaled) => {
    expect(scaleLine(line, factor)).toBe(scaled);
  });

  it("returns the line untouched at the written size", () => {
    expect(scaleLine("2-3 cloves garlic", 1)).toBe("2-3 cloves garlic");
  });
});

describe("splitAmount", () => {
  it.each([
    ["200g pancetta, diced", "200g", "", "pancetta, diced"],
    ["1½ cups of flour", "1½ cups", "", "flour"],
    ["2 carrots", "2", "", "carrots"],
    ["Salt to taste", "", "", "Salt to taste"],
    ["500g 00 flour", "500g", "", "00 flour"],
    ["310ml warm water", "310ml", "", "warm water"],
    ["~2.5g instant yeast", "~2.5g", "", "instant yeast"],
    ["about 1 tsp cumin", "~1 tsp", "", "cumin"],
    ["10g (2 tsp) fine sea salt", "10g", "2 tsp", "fine sea salt"],
    ["2 onions (diced)", "2", "", "onions (diced)"],
  ])("splits %s", (line, amount, alt, rest) => {
    expect(splitAmount(line)).toEqual({ amount, alt, rest });
  });
});

it("is not held up by one endless line", () => {
  const from = performance.now();
  readRecipeText(`## Ingredients\n- ${"1 to ".repeat(10_000)}`);
  expect(performance.now() - from).toBeLessThan(2000);
});
