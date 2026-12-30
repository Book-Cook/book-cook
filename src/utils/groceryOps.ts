import type { Place } from "src/recipeReader";

/**
 * The list itself is worked out from the plan. What is stored is only what the
 * plan doesn't know: what was bought, what someone typed in, and what is at
 * home. They change together, so they are saved and sent together.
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

/** A food at home. */
export type PantryItem = {
  food: string;
  name: string;
  /** The planned meal or typed item it was first bought for. */
  from?: string;
  /** When it was last bought, in milliseconds. */
  at: number;
  /** The date on the pack, as "YYYY-MM-DD", if the cook gave one. */
  useBy?: string;
};

export type GroceryState = {
  ticks: GroceryTick[];
  extras: GroceryExtra[];
  pantry: PantryItem[];
  /** Where the cook keeps a food, if not where most people do. */
  places: { food: string; place: Place }[];
};

export const NO_GROCERIES: GroceryState = {
  ticks: [],
  extras: [],
  pantry: [],
  places: [],
};

export type GroceryOp =
  | { type: "tick"; items: { entry: string; food: string; scale: number }[] }
  | { type: "untick"; items: { entry: string; food: string }[] }
  | { type: "add"; id: string; text: string }
  | { type: "remove"; id: string }
  | {
      type: "stock";
      /** `at` is for a food that wasn't bought just now. */
      items: (Omit<PantryItem, "at"> & { at?: number })[];
    }
  | { type: "place"; food: string; place: Place }
  | { type: "use"; foods: string[] };

/** Stands in for the food of a typed item, which is only one thing. */
export const TYPED_FOOD = "typed";

export const MAX_ITEM_LENGTH = 200;

/** Most changes sent at once. */
export const MAX_OPS = 100;

/** The state after a change, shown before the server has it. */
export const applyGroceryOp = (
  state: GroceryState,
  op: GroceryOp,
  now: number,
): GroceryState => {
  const { ticks, extras, pantry } = state;
  switch (op.type) {
    case "tick":
    case "untick": {
      const others = ticks.filter(
        ({ entry, food }) =>
          !op.items.some((item) => item.entry === entry && item.food === food),
      );
      return {
        ...state,
        ticks:
          op.type === "tick"
            ? [...others, ...op.items.map((item) => ({ ...item, at: now }))]
            : others,
      };
    }
    case "add":
      return {
        ...state,
        extras: [
          ...extras.filter(({ id }) => id !== op.id),
          { id: op.id, text: op.text },
        ],
      };
    case "remove":
      return {
        ...state,
        ticks: ticks.filter(({ entry }) => entry !== op.id),
        extras: extras.filter(({ id }) => id !== op.id),
      };
    case "stock": {
      const foods = new Map(pantry.map((item) => [item.food, item]));
      for (const item of op.items) {
        const from = (foods.get(item.food) ?? item).from;
        foods.set(item.food, { ...item, from, at: item.at ?? now });
      }
      return { ...state, pantry: [...foods.values()] };
    }
    case "place":
      return {
        ...state,
        places: [
          ...state.places.filter(({ food }) => food !== op.food),
          { food: op.food, place: op.place },
        ],
      };
    case "use":
      return {
        ...state,
        pantry: pantry.filter(({ food }) => !op.foods.includes(food)),
      };
  }
};
