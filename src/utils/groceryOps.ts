/**
 * The list itself is worked out from the plan. What is stored is only what the
 * plan doesn't know: what was bought, and what someone typed in.
 */

/** So much of a food was bought for one planned meal, or one typed item. */
export type GroceryTick = {
  entry: string;
  food: string;
  /** The batch size it was bought for. */
  scale: number;
  /** When, in milliseconds. */
  at: number;
};

export type GroceryExtra = { id: string; text: string };

export type GroceryState = { ticks: GroceryTick[]; extras: GroceryExtra[] };

export type GroceryOp =
  | { type: "tick"; items: { entry: string; food: string; scale: number }[] }
  | { type: "untick"; items: { entry: string; food: string }[] }
  | { type: "add"; id: string; text: string }
  | { type: "remove"; id: string };

/** Stands in for the food of a typed item, which is only one thing. */
export const TYPED_FOOD = "typed";

export const MAX_ITEM_LENGTH = 200;

/** Most changes sent at once. */
export const MAX_OPS = 100;

/** The state after a change, shown before the server has it. */
export const applyGroceryOp = (
  { ticks, extras }: GroceryState,
  op: GroceryOp,
  now: number,
): GroceryState => {
  switch (op.type) {
    case "tick":
    case "untick": {
      const others = ticks.filter(
        ({ entry, food }) =>
          !op.items.some((item) => item.entry === entry && item.food === food),
      );
      return {
        extras,
        ticks:
          op.type === "tick"
            ? [...others, ...op.items.map((item) => ({ ...item, at: now }))]
            : others,
      };
    }
    case "add":
      return {
        ticks,
        extras: [
          ...extras.filter(({ id }) => id !== op.id),
          { id: op.id, text: op.text },
        ],
      };
    case "remove":
      return {
        ticks: ticks.filter(({ entry }) => entry !== op.id),
        extras: extras.filter(({ id }) => id !== op.id),
      };
  }
};
