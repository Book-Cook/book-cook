import {
  applyGroceryOp,
  type GroceryState,
  NO_GROCERIES as none,
} from "src/utils/groceryOps";
import { groceryList, type GroceryRow, partOf, toggleRow } from "./groceryList";

const recipe = (...lines: string[]): string =>
  `## Ingredients\n${lines.map((line) => `- ${line}`).join("\n")}\n\n## Steps\n1. Cook it.`;

const pancakes = {
  entry: "mon",
  scale: 1,
  text: recipe("2 eggs", "1 cup water"),
};
const omelette = { entry: "tue", scale: 2, text: recipe("3 eggs", "salt") };

const rows = (...args: Parameters<typeof groceryList>) =>
  groceryList(...args).flatMap((section) => section.rows);

it("adds up meals and typed items, by aisle", () => {
  const state = { ...none, extras: [{ id: "x", text: "4 eggs" }] };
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

const toggle = (
  state: GroceryState,
  row: GroceryRow,
  before?: GroceryRow,
): GroceryState =>
  toggleRow(row, state.pantry, before).reduce(
    (next, op) => applyGroceryOp(next, op, 1),
    state,
  );

const foods = ({ pantry }: GroceryState) => pantry.map(({ food }) => food);

it("puts what was bought in the pantry, and takes a mistake back out", () => {
  const bought = toggle(none, rows([pancakes], none, 0)[0]);
  expect(foods(bought)).toEqual(["Eggs"]);
  const again = toggle(bought, rows([pancakes, omelette], bought, 0)[0]);
  const undone = toggle(again, rows([pancakes, omelette], again, 0)[0]);
  expect(undone).toEqual(none);
});

it("keeps what was already at home when a purchase is taken back", () => {
  const home = toggle(none, rows([pancakes], none, 0)[0]);
  const bought = toggle(home, rows([omelette], home, 0)[0]);
  expect(foods(toggle(bought, rows([omelette], bought, 0)[0]))).toEqual([
    "Eggs",
  ]);
});

it("sets food at home apart, unless more of it is wanted", () => {
  const home = toggle(none, rows([pancakes], none, 0)[0]);
  const partOfEggs = (...args: Parameters<typeof groceryList>) =>
    partOf(rows(...args)[0]);
  expect(partOfEggs([omelette], home, 0)).toBe("home");
  expect(partOfEggs([pancakes, omelette], home, 0)).toBe("buy");
  const typed = { ...home, extras: [{ id: "x", text: "eggs" }] };
  expect(partOfEggs([omelette], typed, 0)).toBe("buy");
});

it("puts food at home back on the list, and back at home just as it was", () => {
  const home = {
    ...none,
    pantry: [{ food: "Eggs", name: "Eggs", at: 1, useBy: "2027-01-09" }],
  };
  const [before] = rows([omelette], home, 0);
  const needed = toggle(home, before);
  const [row] = rows([omelette], needed, 0);
  expect(partOf(row)).toBe("buy");
  expect(toggle(needed, row, before)).toEqual(home);
});

it("keeps paper towels out of the pantry", () => {
  const state = {
    ...none,
    extras: [
      { id: "x", text: "Paper towels" },
      { id: "y", text: "2 fresh limes" },
      { id: "z", text: "Gyoza" },
    ],
  };
  const after = rows([], state, 0).reduce(
    (next, row) => toggle(next, row),
    state,
  );
  expect(foods(after)).toEqual(["Limes", "other:gyoza"]);
});
