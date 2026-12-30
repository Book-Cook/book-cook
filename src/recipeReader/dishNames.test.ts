import { dishNames } from "./dishNames";

const names = (title: string) => dishNames(title).map(({ name }) => name);

describe("dishNames", () => {
  it.each([
    ["Easy Beef Stroganoff with Mushrooms", ["stroganoff", "beef stroganoff"]],
    ["One-pan Lasagne", ["lasagne"]],
    ["15-Minute Ramen", ["ramen"]],
    ["The Best Ever", []],
  ])("finds the dish in %s", (title, expected) => {
    expect(names(title)).toEqual(expected);
  });

  it("reads one and many of a dish as the same", () => {
    expect(dishNames("Crumpet")[0].key).toBe(dishNames("Crumpets")[0].key);
  });
});
