import { likesToday, luckOf } from "./taste";

const DAY_MS = 24 * 60 * 60 * 1000;
const NOON = Date.UTC(2026, 5, 1, 12);

const likes = new Map([
  ["thai", 4],
  ["soup", 2],
  ["pasta", 1],
]);
const orderAt = (now: number, cook = "a"): string =>
  likesToday(likes, luckOf(cook, now)).join();

describe("what a cook is suggested today", () => {
  it("stays the same all day", () => {
    expect(orderAt(NOON + DAY_MS / 3)).toBe(orderAt(NOON));
  });

  it("varies by day, led most often by what is liked most", () => {
    const leads = Array.from({ length: 300 }, (_, day) =>
      orderAt(NOON + day * DAY_MS)
        .split(",")
        .at(0),
    );
    const daysOf = (tag: string): number =>
      leads.filter((lead) => lead === tag).length;
    expect(daysOf("thai")).toBeGreaterThan(daysOf("soup"));
    expect(daysOf("soup")).toBeGreaterThan(daysOf("pasta"));
    expect(daysOf("pasta")).toBeGreaterThan(0);
  });
});
