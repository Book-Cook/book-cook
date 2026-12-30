import { dueSoon, pantryRows } from "./pantryRows";
import { fromIsoDate } from "../Plan/planDates";

const NOW = "2026-05-10";
const at = fromIsoDate(NOW).getTime();
const item = (food: string, useBy?: string) => ({
  food,
  name: food,
  at,
  useBy,
});

it("reminds of food with two days or less left, unless a meal uses it", () => {
  const rows = pantryRows({
    places: [],
    pantry: [
      item("past", "2026-05-09"),
      item("today", "2026-05-10"),
      item("soon", "2026-05-12"),
      item("later", "2026-05-13"),
      item("planned", "2026-05-11"),
      item("planned late", "2026-05-11"),
      item("undated"),
    ],
  });
  const planned = [
    { date: "2026-05-11", foods: ["planned"] },
    { date: "2026-05-12", foods: ["planned late"] },
  ];
  expect(dueSoon(rows, NOW, planned).map(({ item }) => item.food)).toEqual([
    "today",
    "planned late",
    "soon",
  ]);
});
