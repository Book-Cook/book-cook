import {
  applyGroceryOp,
  type GroceryState,
  NO_GROCERIES as none,
} from "src/utils/groceryOps";
import {
  AT_HOME,
  groceryList,
  type GroceryRow,
  toggleRow,
} from "./groceryList";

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

const toggle = (state: GroceryState, row: GroceryRow): GroceryState =>
  toggleRow(row, state.pantry).reduce(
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
  const aisleOfEggs = (...args: Parameters<typeof groceryList>) =>
    groceryList(...args).find(({ rows: [{ key }] }) => key === "Eggs")?.aisle;
  expect(aisleOfEggs([omelette], home, 0)).toBe(AT_HOME);
  expect(aisleOfEggs([pancakes, omelette], home, 0)).toBe("Dairy & eggs");
  const typed = { ...home, extras: [{ id: "x", text: "eggs" }] };
  expect(aisleOfEggs([omelette], typed, 0)).toBe("Dairy & eggs");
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
  const after = rows([], state, 0).reduce(toggle, state);
  expect(foods(after)).toEqual(["Limes", "other:gyoza"]);
});
