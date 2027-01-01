import { eachOnce, searchOwn } from "./searchOwn";

import type { Recipe } from "../../clientToServer/types";

const recipe = (title: string, data: string, createdAt: string) =>
  ({ _id: title, title, data, createdAt }) as Recipe;

const recipes = [
  recipe(
    "Weeknight curry",
    "Ingredients\n- 2 chicken thighs\n- 1 can coconut milk\n\nInstructions\n1. Fry in the pan.",
    "2024-01-03",
  ),
  recipe("Chicken soup", "Ingredients\n- 1 carrot", "2024-01-01"),
];
const titles = (query: string) =>
  searchOwn(recipes, query).map(({ recipe: { title } }) => title);

describe("searchOwn", () => {
  it("finds by title first, then by ingredient, needing every word", () => {
    expect(titles("chicken")).toEqual(["Chicken soup", "Weeknight curry"]);
    expect(titles("curry COCONUT")).toEqual(["Weeknight curry"]);
    expect(titles("chicken tofu")).toEqual([]);
    expect(searchOwn(recipes, "thigh")[0].ingredient).toBe("2 chicken thighs");
  });

  it("ignores words that are only in the steps", () => {
    expect(titles("pan")).toEqual([]);
  });

  it("puts names starting so first, and ignores accents", () => {
    const named = ["Rice", "Spiced Ice", "Ice cream", "Jalapeño dip"].map(
      (title) => recipe(title, "Ingredients\n- 1 cup rice", "2024-01-01"),
    );
    const found = (query: string) =>
      searchOwn(named, query).map(({ recipe: { title } }) => title);
    expect(found("ice")).toEqual(["Ice cream", "Spiced Ice", "Rice"]);
    expect(found("jalapeno")).toEqual(["Jalapeño dip"]);
  });
});

describe("eachOnce", () => {
  const dish = (_id: string, owner: string, title: string, from?: string) =>
    ({
      _id,
      owner,
      title,
      ...(from && { copiedFrom: { id: from } }),
    }) as Recipe;

  it("keeps the viewer's own of a dish saved twice, and renamed copies", () => {
    const kept = eachOnce(
      [
        dish("original", "partner", "Chili"),
        dish("mine", "me", "Chili", "original"),
        dish("renamed", "me", "Hot chili", "original"),
        dish("unrelated", "partner", "Chili"),
      ],
      "me",
    );
    expect(kept.map(({ _id }) => _id)).toEqual([
      "mine",
      "renamed",
      "unrelated",
    ]);
  });
});
