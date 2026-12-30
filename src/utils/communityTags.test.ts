import { narrowingTags, tagCalled } from "./communityTags";

it("knows a tag by its typed name", () => {
  expect(["Beef", " noodle ", "Soups", "beef stew"].map(tagCalled)).toEqual([
    "beef",
    "noodles",
    "soup",
    undefined,
  ]);
});

it("narrows only by what was not already asked for", () => {
  const recipes = [
    { tags: ["beef", "pork", "stew", "corned beef"] },
    { tags: ["beef", "stew", "quick"] },
    { tags: ["beef"] },
  ];
  expect(narrowingTags(recipes, { tags: ["beef"] })).toEqual(["stew", "quick"]);
  expect(narrowingTags(recipes, { search: "Corned beef" })).toEqual([
    "stew",
    "pork",
    "quick",
  ]);
});
