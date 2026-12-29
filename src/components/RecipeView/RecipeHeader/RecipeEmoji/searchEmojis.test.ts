import { OTHER_EMOJIS } from "./allEmojis";
import { FOOD_EMOJIS } from "./foodEmojis";
import { searchEmojis, suggestEmojis } from "./searchEmojis";

const symbols = (found: { emoji: string }[]) => found.map(({ emoji }) => emoji);

describe("searchEmojis", () => {
  it("finds plurals and partial words, name matches first", () => {
    expect(symbols(searchEmojis("tacos"))[0]).toBe("🌮");
    expect(symbols(searchEmojis("chick"))[0]).toBe("🍗");
    expect(symbols(searchEmojis("fries"))[0]).toBe("🍟");
    expect(searchEmojis("zzz")).toEqual([]);
  });

  it("offers any single emoji that is pasted in", () => {
    expect(symbols(searchEmojis("🦄"))).toEqual(["🦄"]);
    expect(searchEmojis("🦄🦄")).toEqual([]);
  });

  it("offers every emoji there is just once", () => {
    const all = [...FOOD_EMOJIS, ...OTHER_EMOJIS];
    expect(symbols(searchEmojis("unicorn", all))).toEqual(["🦄"]);
    expect(new Set(symbols(all)).size).toBe(all.length);
    expect(
      all.filter(({ emoji }) => searchEmojis(emoji, all)[0]?.emoji !== emoji),
    ).toEqual([]);
  });
});

describe("suggestEmojis", () => {
  it("puts the best match for the title first", () => {
    expect(
      symbols(suggestEmojis("Chicken Tacos", 9)).slice(0, 2).sort(),
    ).toEqual(["🌮", "🍗"].sort());
    expect(suggestEmojis("Grandma's Tuesday", 9)).toEqual([]);
  });
});
