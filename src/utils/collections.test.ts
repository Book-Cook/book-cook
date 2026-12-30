import { changedTags, collectionsOf } from "./collections";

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
