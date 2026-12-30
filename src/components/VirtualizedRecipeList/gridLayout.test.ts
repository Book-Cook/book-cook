import { getFullRowPageSize, getRecipeGridColumnCount } from "./gridLayout";

describe("getRecipeGridColumnCount", () => {
  it("fits as many 240px columns as the width allows after padding and gaps", () => {
    // 3 columns need 3 * 240 + 2 * 16 gaps = 752px
    expect(getRecipeGridColumnCount(751)).toBe(2);
    expect(getRecipeGridColumnCount(752)).toBe(3);
    expect(getRecipeGridColumnCount(1376)).toBe(5);
  });

  it("shows two across on a phone", () => {
    expect(getRecipeGridColumnCount(288)).toBe(2);
    expect(getRecipeGridColumnCount(358)).toBe(2);
  });
});

describe("getFullRowPageSize", () => {
  it.each([
    [1, 20],
    [2, 20],
    [3, 21],
    [4, 20],
    [5, 20],
    [6, 24],
    [7, 21],
  ])("fills every row with %i columns (%i recipes)", (columns, expected) => {
    expect(getFullRowPageSize(columns)).toBe(expected);
    expect(expected % columns).toBe(0);
  });
});
