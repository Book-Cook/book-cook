import { changedTags, collectionsOf } from "./collections";

describe("collectionsOf", () => {
  it("counts each recipe once, largest first, with a photo as the cover", () => {
    expect(
      collectionsOf([
        { tags: ["baking", "dinner"], emoji: "🍞" },
        { tags: ["dinner", "dinner"], emoji: "🍲", imageURL: "soup.jpg" },
        { tags: null },
      ]),
    ).toEqual([
      { name: "dinner", count: 2, emoji: "🍞", imageURL: "soup.jpg" },
      { name: "baking", count: 1, emoji: "🍞", imageURL: undefined },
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
