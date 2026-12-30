import { searchOwn } from "./searchOwn";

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
  searchOwn(recipes, query).map(({ title }) => title);

describe("searchOwn", () => {
  it("finds by title first, then by ingredient, needing every word", () => {
    expect(titles("chicken")).toEqual(["Chicken soup", "Weeknight curry"]);
    expect(titles("curry COCONUT")).toEqual(["Weeknight curry"]);
    expect(titles("chicken tofu")).toEqual([]);
  });

  it("ignores words that are only in the steps", () => {
    expect(titles("pan")).toEqual([]);
  });

  it("shows the newest when nothing is typed", () => {
    expect(titles(" ")).toEqual(["Weeknight curry", "Chicken soup"]);
  });
});
