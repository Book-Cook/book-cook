import { findUrl, isSingleUrl } from "./recipeImportLinks";

describe("findUrl", () => {
  it("pulls the link out of share-sheet text", () => {
    expect(findUrl(undefined, "Try this! https://x.com/r/1 so good")).toBe(
      "https://x.com/r/1",
    );
    expect(findUrl("no link", ["array"])).toBeNull();
  });
});

describe("isSingleUrl", () => {
  it("only matches text that is just one link", () => {
    expect(isSingleUrl("  https://x.com/r/1\n")).toBe(true);
    expect(isSingleUrl("see https://x.com/r/1")).toBe(false);
    expect(isSingleUrl("https://a.com https://b.com")).toBe(false);
  });
});
