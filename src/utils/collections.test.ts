import { collectionsOf, usefulness } from "./collections";

describe("collectionsOf", () => {
  it("counts each recipe once, the most useful first", () => {
    expect(
      collectionsOf(
        [{ tags: ["dinner", "baking"] }, { tags: ["dinner", "dinner"] }, {}],
        (name) => (name === "baking" ? 2 : undefined),
      ),
    ).toMatchObject([
      { name: "baking", count: 1 },
      { name: "dinner", count: 2 },
    ]);
  });
});

describe("usefulness", () => {
  const worth = (count: number, used?: number): number =>
    usefulness({ name: "tag", count, used });

  it("puts what was cooked lately above what is on most recipes", () => {
    expect(worth(5, 4)).toBeGreaterThan(worth(40, 4));
    expect(worth(5)).toBeLessThan(worth(5, 4));
  });

  it("puts a tag on one recipe last when nothing was used", () => {
    expect(worth(1)).toBeLessThan(worth(5));
    expect(worth(1)).toBeLessThan(worth(40));
  });
});
