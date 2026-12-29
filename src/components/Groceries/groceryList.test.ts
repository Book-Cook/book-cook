import { applyGroceryOp, type GroceryState } from "src/utils/groceryOps";
import { groceryList } from "./groceryList";

const recipe = (...lines: string[]): string =>
  `## Ingredients\n${lines.map((line) => `- ${line}`).join("\n")}\n\n## Steps\n1. Cook it.`;

const pancakes = {
  entry: "mon",
  scale: 1,
  text: recipe("2 eggs", "1 cup water"),
};
const omelette = { entry: "tue", scale: 2, text: recipe("3 eggs", "salt") };

const none: GroceryState = { ticks: [], extras: [] };

const rows = (...args: Parameters<typeof groceryList>) =>
  groceryList(...args).flatMap((section) => section.rows);

it("adds up meals and typed items, by aisle", () => {
  const state = { ticks: [], extras: [{ id: "x", text: "4 eggs" }] };
  const list = groceryList([pancakes, omelette], state, 0);
  expect(
    list.map(({ aisle, rows: [row] }) => [aisle, row.name, row.amount]),
  ).toEqual([
    ["Dairy & eggs", "Eggs", "12"],
    ["Spices", "Salt", ""],
  ]);
});

it("asks only for the extra when a meal is added after buying", () => {
  const [eggs] = rows([pancakes], none, 0);
  const bought = applyGroceryOp(none, { type: "tick", items: eggs.items }, 1);
  expect(rows([pancakes], bought, 0)[0]).toMatchObject({
    done: true,
    amount: "2",
  });
  expect(rows([pancakes, omelette], bought, 0)[0]).toMatchObject({
    done: false,
    amount: "6",
  });
  expect(rows([{ ...pancakes, scale: 3 }], bought, 0)[0].amount).toBe("4");
});

it("drops a typed item the day after it was bought", () => {
  const added = applyGroceryOp(none, { type: "add", id: "x", text: "Ice" }, 1);
  const [ice] = rows([], added, 0);
  const bought = applyGroceryOp(added, { type: "tick", items: ice.items }, 5);
  expect(rows([], bought, 5)[0]).toMatchObject({ name: "Ice", done: true });
  expect(rows([], bought, 6)).toEqual([]);
});
