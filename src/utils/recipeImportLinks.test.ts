import {
  buildBookmarklet,
  findUrl,
  isSingleUrl,
  readBookmarkletPayload,
} from "./recipeImportLinks";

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

describe("bookmarklet payload", () => {
  it("round-trips through the URL fragment", () => {
    const sent = { url: "https://x.com/r/1", jsonLd: ['{"@type":"Recipe"}'] };
    const hash = `#import=${encodeURIComponent(JSON.stringify(sent))}`;
    expect(readBookmarkletPayload(hash)).toEqual({ ...sent, text: undefined });
  });

  it("ignores other fragments and junk", () => {
    expect(readBookmarkletPayload("#comments")).toBeNull();
    expect(readBookmarkletPayload("#import=%7Bbad")).toBeNull();
    expect(readBookmarkletPayload("#import=%7B%7D")).toBeNull();
  });

  it("builds a bookmarklet that opens this app's import page", () => {
    const bookmarklet = buildBookmarklet("https://book-cook.vercel.app");
    expect(bookmarklet.startsWith("javascript:")).toBe(true);
    expect(bookmarklet).toContain('"https://book-cook.vercel.app/import#import="');
  });
});
