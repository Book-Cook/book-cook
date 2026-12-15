import { formatDate } from "./formatDate";

describe("formatDate", () => {
  it.each([
    "2026-12-14T20:00:00.000Z",
    "2024-01-01T12:00:00.000Z",
    "2025-05-09T08:30:00.000Z",
    "1999-02-28T23:59:59.000Z",
  ])("matches the en-US medium date for %s", (value) => {
    const expected = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(value));

    expect(formatDate(value)).toBe(expected);
  });

  it("returns unparseable input unchanged", () => {
    expect(formatDate("not a date")).toBe("not a date");
  });
});
