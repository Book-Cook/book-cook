import { changedTags, collectionsOf, usefulness } from "./collections";

describe("collectionsOf", () => {
  it("counts each recipe once, last edited first", () => {
    expect(
      collectionsOf(
        [
          { tags: ["baking", "dinner"], createdAt: "2026-01-02" },
          {
            tags: ["dinner", "dinner"],
            createdAt: "2026-01-01",
          },
          { tags: null },
        ],
        (name) => (name === "baking" ? "2026-01-03" : undefined),
      ),
    ).toEqual([
      {
        name: "baking",
        count: 1,
        editedAt: "2026-01-03T00:00:00.000Z",
      },
      {
        name: "dinner",
        count: 2,
        editedAt: "2026-01-02T00:00:00.000Z",
      },
    ]);
  });
});

describe("usefulness", () => {
  const worth = (count: number, used?: number): number =>
    usefulness({ name: "tag", editedAt: "", count, used });

  it("puts what was cooked lately above what is on most recipes", () => {
    expect(worth(5, 4)).toBeGreaterThan(worth(40, 4));
    expect(worth(5)).toBeLessThan(worth(5, 4));
  });

  it("puts a tag on one recipe last when nothing was used", () => {
    expect(worth(1)).toBeLessThan(worth(5));
    expect(worth(1)).toBeLessThan(worth(40));
  });
});

describe("changedTags", () => {
  it("renames, adds and removes together", () => {
    const change = {
      name: "supper",
      from: "dinner",
      add: ["new"],
      remove: ["out"],
    };
    expect(changedTags("kept", ["dinner", "quick"], change)).toEqual([
      "quick",
      "supper",
    ]);
    expect(changedTags("both", ["supper", "dinner"], change)).toEqual([
      "supper",
    ]);
    expect(changedTags("out", ["dinner"], change)).toEqual([]);
    expect(changedTags("new", ["quick"], change)).toEqual(["quick", "supper"]);
    expect(changedTags("other", ["quick"], change)).toEqual(["quick"]);
  });
});
