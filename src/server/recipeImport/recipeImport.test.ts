/** @jest-environment node */

import {
  extractJsonLdBlocks,
  formatDuration,
  parseRecipeJsonLd,
  toRecipeMarkdown,
} from "./parseRecipe";
import { isFetchableUrl } from "./publicFetch";
import { normaliseSourceUrl, readRecipe } from "./readRecipe";

import http from "node:http";
import https from "node:https";

const PAGE = "https://example.com/recipes/pasta";

const recipeNode = (extra: Record<string, unknown> = {}) => ({
  "@type": "Recipe",
  name: "Weeknight Pasta",
  recipeIngredient: ["200g spaghetti", "2 cloves garlic"],
  recipeInstructions: [
    { "@type": "HowToStep", text: "Boil the pasta." },
    { "@type": "HowToStep", text: "Fry the garlic." },
  ],
  ...extra,
});

const parse = (node: unknown) =>
  parseRecipeJsonLd([JSON.stringify(node)], PAGE);

describe("isFetchableUrl", () => {
  it.each([
    "http://127.0.0.1/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[2002:7f00:1::]/",
  ])("refuses %s", async (url) => {
    expect(await isFetchableUrl(url)).toBeNull();
  });

  it("allows public addresses", async () => {
    expect(await isFetchableUrl("https://[2606:4700::1111]/")).not.toBeNull();
    expect(await isFetchableUrl("https://1.1.1.1/")).not.toBeNull();
  });
});

describe("parseRecipeJsonLd", () => {
  it("finds the recipe inside a Yoast-style @graph", () => {
    const recipe = parse({
      "@context": "https://schema.org",
      "@graph": [{ "@type": "WebPage" }, recipeNode()],
    });
    expect(recipe?.title).toBe("Weeknight Pasta");
    expect(recipe?.sections).toEqual([
      { steps: ["Boil the pasta.", "Fry the garlic."] },
    ]);
  });

  it("matches a recipe typed as an array and skips broken blocks", () => {
    const recipe = parseRecipeJsonLd(
      [
        "{not json",
        JSON.stringify(recipeNode({ "@type": ["Recipe", "NewsArticle"] })),
      ],
      PAGE,
    );
    expect(recipe?.title).toBe("Weeknight Pasta");
  });

  it("keeps named sections and drops tips", () => {
    const recipe = parse(
      recipeNode({
        recipeInstructions: [
          {
            "@type": "HowToSection",
            name: "Sauce:",
            itemListElement: [
              { "@type": "HowToStep", text: "Mix the sauce." },
              { "@type": "HowToTip", text: "Taste as you go." },
            ],
          },
          {
            "@type": "HowToSection",
            name: "Noodles",
            itemListElement: ["Soak."],
          },
        ],
      }),
    );
    expect(recipe?.sections).toEqual([
      { name: "Sauce", steps: ["Mix the sauce."] },
      { name: "Noodles", steps: ["Soak."] },
    ]);
  });

  it("strips HTML and entities, and tidies WP Recipe Maker notes", () => {
    const recipe = parse(
      recipeNode({
        name: "Mac &amp; <b>Cheese</b> &lt;script&gt;",
        recipeIngredient: [
          "2 cloves garlic (, finely chopped)",
          "oil ((or butter))",
        ],
        recipeInstructions: "Boil.\nDrain.",
      }),
    );
    expect(recipe?.title).toBe("Mac & Cheese");
    expect(recipe?.ingredients).toEqual([
      "2 cloves garlic, finely chopped",
      "oil (or butter)",
    ]);
    expect(recipe?.sections[0].steps).toEqual(["Boil.", "Drain."]);
  });

  it("reads image, yield, time and tags in their common shapes", () => {
    const recipe = parse(
      recipeNode({
        image: [{ "@type": "ImageObject", url: "/img/pasta.jpg" }],
        recipeYield: ["4", "4 bowls"],
        totalTime: "PT1H10M",
        recipeCuisine: "Italian",
        recipeCategory: ["Dinner", "dinner", "Chicken breast cuisine"],
      }),
    );
    expect(recipe?.imageURL).toBe("https://example.com/img/pasta.jpg");
    expect(recipe?.yield).toBe("Serves 4");
    expect(recipe?.totalTime).toBe("1 hr 10 min");
    expect(recipe?.tags).toEqual(["italian", "dinner"]);
  });

  it("returns null when a page has no usable recipe", () => {
    expect(parse({ "@type": "Article", name: "Not food" })).toBeNull();
    expect(
      parse(recipeNode({ recipeIngredient: [], recipeInstructions: [] })),
    ).toBeNull();
  });
});

it("reads hostile pages without slowing down", () => {
  const from = performance.now();
  expect(extractJsonLdBlocks("<script ".repeat(100_000))).toEqual([]);
  parseRecipeJsonLd(
    [
      JSON.stringify({
        "@type": "Recipe",
        name: "Soup",
        recipeIngredient: ["<".repeat(50_000) + ">".repeat(50_000)],
        recipeInstructions: ["Stir"],
      }),
    ],
    "https://example.com/soup",
  );
  expect(performance.now() - from).toBeLessThan(2000);
});

describe("formatDuration", () => {
  it.each([
    ["PT45M", "45 min"],
    ["PT2H", "2 hr"],
    ["PT115M", "1 hr 55 min"],
    ["40 minutes", "40 minutes"],
    ["PT0S", undefined],
  ])("%s -> %s", (input, expected) => {
    expect(formatDuration(input)).toBe(expected);
  });
});

describe("toRecipeMarkdown", () => {
  it("writes ingredients as a list and sections as numbered steps", () => {
    const markdown = toRecipeMarkdown({
      title: "Pasta",
      ingredients: ["pasta"],
      sections: [{ name: "Sauce", steps: ["Mix."] }],
      yield: "Serves 2",
      totalTime: "15 min",
      tags: [],
    });
    expect(markdown).toBe(
      "Serves 2 · 15 min\n\n# Ingredients\n\n- pasta\n\n# Steps\n\n## Sauce\n\n1. Mix.",
    );
  });
});

describe("normaliseSourceUrl", () => {
  it("drops tracking params and the fragment", () => {
    expect(
      normaliseSourceUrl(
        "https://example.com/r?id=3&utm_source=x&fbclid=y#comments",
      ),
    ).toBe("https://example.com/r?id=3");
  });

  it("rejects things that are not web links", () => {
    expect(normaliseSourceUrl("javascript:alert(1)")).toBeNull();
    expect(normaliseSourceUrl("not a url")).toBeNull();
  });
});

describe("readRecipe", () => {
  it.each([
    "http://localhost/",
    "http://127.0.0.1/",
    "http://10.0.0.5/",
    "http://169.254.169.254/latest/meta-data/",
    "http://[::1]/",
    "http://example.com:8080/",
  ])("refuses to fetch %s", async (url) => {
    const httpSpy = jest.spyOn(http, "get");
    const httpsSpy = jest.spyOn(https, "get");
    const result = await readRecipe({ url });
    expect(result).toEqual({ ok: false, reason: "unreachable" });
    expect(httpSpy).not.toHaveBeenCalled();
    expect(httpsSpy).not.toHaveBeenCalled();
    httpSpy.mockRestore();
    httpsSpy.mockRestore();
  });
});
