import { planItemsOf, planOpSchema } from "src/server/mealPlan";
import { applyPlanOp, type PlanOp } from "src/utils/mealPlanOps";

const id = "a".repeat(24);
type Item = { id: string; scale?: number; note?: string };
const days: Record<string, Item[]> = {
  "2026-03-02": [
    { id: "1", scale: 1 },
    { id: "2", note: "Leftovers" },
  ],
};
const itemsOn = (date: string): Item[] => days[date] ?? [];

describe("applyPlanOp", () => {
  it("adds once per id", () => {
    const op: PlanOp<Item> = {
      type: "add",
      date: "2026-03-02",
      item: { id: "1", scale: 2 },
    };
    expect(applyPlanOp(op, itemsOn)[0].items).toEqual([
      { id: "2", note: "Leftovers" },
      { id: "1", scale: 2 },
    ]);
  });

  it("updates only fields the entry has", () => {
    const [day] = applyPlanOp(
      { type: "update", date: "2026-03-02", id: "2", scale: 3, note: "Out" },
      itemsOn,
    );
    expect(day.items[1]).toEqual({ id: "2", note: "Out" });
  });

  it("moves to the end of another day", () => {
    days["2026-03-03"] = [{ id: "3", scale: 1 }];
    expect(
      applyPlanOp(
        { type: "move", from: "2026-03-02", to: "2026-03-03", id: "1" },
        itemsOn,
      ),
    ).toEqual([
      { date: "2026-03-02", items: [{ id: "2", note: "Leftovers" }] },
      {
        date: "2026-03-03",
        items: [
          { id: "3", scale: 1 },
          { id: "1", scale: 1 },
        ],
      },
    ]);
  });

  it("changes nothing moving a missing entry or onto the same day", () => {
    const move = {
      type: "move",
      from: "2026-03-02",
      to: "2026-03-02",
    } as const;
    expect(applyPlanOp({ ...move, id: "1" }, itemsOn)).toEqual([]);
    expect(
      applyPlanOp({ ...move, to: "2026-03-05", id: "x" }, itemsOn),
    ).toEqual([]);
  });
});

describe("planOpSchema", () => {
  it.each([
    ["an impossible date", { type: "remove", date: "2026-02-31", id: "1" }],
    [
      "an unknown size",
      {
        type: "add",
        date: "2026-03-02",
        item: { id: "1", recipeId: id, scale: 5 },
      },
    ],
    [
      "an empty note",
      { type: "add", date: "2026-03-02", item: { id: "1", note: "  " } },
    ],
    [
      "extra fields",
      { type: "remove", date: "2026-03-02", id: "1", userId: "x" },
    ],
  ])("rejects %s", (_name, op) => {
    expect(planOpSchema.safeParse(op).success).toBe(false);
  });
});

describe("planItemsOf", () => {
  it("reads the old planner's days in time order", () => {
    const other = "b".repeat(24);
    expect(
      planItemsOf({
        date: "2026-01-05",
        meals: {
          timeSlots: [{ time: "19:30", meals: [{ recipeId: id }] }],
          breakfast: { recipeId: other },
          lunch: { recipeId: "not-an-id" },
        },
      }),
    ).toEqual([
      { id: "legacy-2026-01-05-0", recipeId: other, scale: 1 },
      { id: "legacy-2026-01-05-1", recipeId: id, scale: 1 },
    ]);
  });

  it("drops malformed entries", () => {
    expect(
      planItemsOf({ items: [{ id: "1", note: "Out" }, { id: "2" }] }),
    ).toEqual([{ id: "1", note: "Out" }]);
  });
});
