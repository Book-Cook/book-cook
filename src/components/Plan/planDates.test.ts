import { formatWeek, isIsoDate, weekOf, weekStartOf } from "./planDates";

describe("planDates", () => {
  it("starts weeks on Monday", () => {
    expect(weekStartOf("2026-03-01")).toBe("2026-02-23");
    expect(weekStartOf("2026-03-02")).toBe("2026-03-02");
    expect(weekOf("2026-02-23")[6]).toBe("2026-03-01");
  });

  it("names both months when a week crosses one", () => {
    expect(formatWeek("2025-12-29")).toMatch(/Dec 29 – Jan 4/);
    expect(formatWeek("2026-03-02")).toMatch(/Mar 2 – 8/);
    expect(formatWeek("2026-03-08", "2026-03-08")).toBe("Mar 8");
  });

  it("rejects impossible days", () => {
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("2028-02-29")).toBe(true);
  });
});
