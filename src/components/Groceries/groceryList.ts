import {
  isByProduct,
  isHousehold,
  type Purchase,
  purchasesIn,
  purchaseTyped,
  readRecipeText,
  totalToBuy,
} from "src/recipeReader";
import {
  type GroceryOp,
  type GroceryState,
  MAX_ITEM_LENGTH,
  type PantryItem,
  TYPED_FOOD,
} from "src/utils/groceryOps";

export type PlannedMeal = { entry: string; scale: number; text: string };

export type GroceryRow = {
  key: string;
  name: string;
  amount: string;
  done: boolean;
  /** What a tick on this row covers. */
  items: { entry: string; food: string; scale: number }[];
  /** The typed items in it. */
  typed: string[];
  /** Goes in the pantry once bought; typed "paper towels" don't. */
  isFood: boolean;
  /** What there is at home, though maybe not enough. */
  atHome?: PantryItem;
};

export type GrocerySection = { aisle: string; rows: GroceryRow[] };

/** Still to buy, already at home, or checked off. */
export type GroceryPart = "buy" | "home" | "done";

export const partOf = ({ done, atHome }: GroceryRow): GroceryPart => {
  if (done) {
    return "done";
  }
  return atHome ? "home" : "buy";
};

/** The order of a walk through the shop. Tap water and ice aren't bought. */
export const AISLES: Purchase["aisle"][] = [
  "Produce",
  "Bakery",
  "Meat & fish",
  "Dairy & eggs",
  "Frozen",
  "Cupboard",
  "Baking",
  "Spices",
  "Drinks",
  "Other",
];

/** "Tare (per bowl, multiply by 2)" lists half of what to buy. */
const timesIn = (group = ""): number =>
  Number(/\bmultiply by (\d)\b/i.exec(group)?.[1] ?? 1);

const MAX_READ = 1000;
const read = new Map<string, Purchase[]>();

/** What a recipe needs. Remembered, as the list is redrawn on every tick. */
export const recipePurchases = (text: string): Purchase[] => {
  let purchases = read.get(text);
  if (!purchases) {
    purchases = readRecipeText(text).ingredients.flatMap((ingredient) => {
      const times = timesIn(ingredient.group);
      return purchasesIn(ingredient.text).map((purchase) => ({
        ...purchase,
        amounts: purchase.amounts.map((amount) => ({
          ...amount,
          size: amount.size * times,
        })),
      }));
    });
    if (read.size >= MAX_READ) {
      read.clear();
    }
    read.set(text, purchases);
  }
  return purchases;
};

type Need = {
  entry: string;
  food: string;
  scale: number;
  purchase: Purchase;
  typed: boolean;
};

const isTyped = ({ typed }: Need): boolean => typed;

const rowOf = (
  key: string,
  needs: Need[],
  ticks: Map<string, number>,
  pantry: PantryItem[],
): GroceryRow => {
  const left = needs
    .map((need) => ({
      ...need,
      left: need.scale - (ticks.get(`${need.entry}/${need.food}`) ?? 0),
    }))
    .filter((need) => need.left > 0);
  const done = left.length === 0;
  // Bought for one meal but not for another added since: only the extra.
  const shown = done
    ? needs.map(({ purchase, scale }) => ({ purchase, factor: scale }))
    : left.map((need) => ({ purchase: need.purchase, factor: need.left }));
  return {
    key,
    name: (needs.find(({ typed }) => !typed) ?? needs[0]).purchase.name,
    amount: totalToBuy(
      shown.map(({ purchase, factor }) => ({
        amounts: purchase.amounts,
        factor,
      })),
    ),
    done,
    items: [
      ...new Map(
        needs.map(({ entry, food, scale }) => [entry, { entry, food, scale }]),
      ).values(),
    ],
    typed: needs.filter(isTyped).map(({ entry }) => entry),
    isFood:
      !needs.every(isTyped) ||
      !(
        isHousehold(needs[0].purchase.name) ||
        isByProduct(needs[0].purchase.name)
      ),
    // What was typed in, or bought for only some of these meals, is wanted
    // whatever is at home.
    atHome: needs.some(
      ({ entry, food, typed }) => typed || ticks.has(`${entry}/${food}`),
    )
      ? undefined
      : pantry.find(({ food }) => food === key),
  };
};

/**
 * Everything to buy, by aisle. Typed items bought before `today` (in
 * milliseconds) are over with.
 */
export const groceryList = (
  meals: PlannedMeal[],
  { ticks, extras, pantry }: GroceryState,
  today: number,
): GrocerySection[] => {
  const over = new Set(
    ticks
      .filter(({ food, at }) => food === TYPED_FOOD && at < today)
      .map(({ entry }) => entry),
  );
  const needs = [
    ...meals.flatMap(({ entry, scale, text }) =>
      recipePurchases(text).map((purchase) => ({
        entry,
        scale,
        purchase,
        food: purchase.key,
        typed: false,
      })),
    ),
    ...extras
      .filter(({ id }) => !over.has(id))
      .map(({ id, text }) => ({
        entry: id,
        scale: 1,
        purchase: purchaseTyped(text),
        food: TYPED_FOOD,
        typed: true,
      })),
  ];
  const byFood = new Map<string, Need[]>();
  for (const need of needs) {
    const same = byFood.get(need.purchase.key);
    if (same) {
      same.push(need);
    } else {
      byFood.set(need.purchase.key, [need]);
    }
  }
  const scales = new Map(
    ticks.map(({ entry, food, scale }) => [`${entry}/${food}`, scale]),
  );
  const aisleOf = ({ purchase, typed }: Need): Purchase["aisle"] =>
    // Someone who types "ice" does want to buy it.
    purchase.aisle === "Tap" && typed ? "Other" : purchase.aisle;
  return AISLES.map((aisle) => ({
    aisle,
    rows: [...byFood]
      .map(([key, same]) => ({
        key,
        same: same.filter((need) => aisleOf(need) !== "Tap"),
      }))
      .filter(({ same }) => same.length > 0 && aisleOf(same[0]) === aisle)
      .map(({ key, same }) => rowOf(key, same, scales, pantry))
      .sort((a, b) => a.name.localeCompare(b.name)),
  })).filter(({ rows }) => rows.length > 0);
};

/**
 * Buying puts a food in the pantry; taking that back takes it out again.
 * Unticking what is at home says there is none, unless `before` that it was.
 */
export const toggleRow = (
  { key, name, done, items, isFood, atHome }: GroceryRow,
  pantry: PantryItem[],
  before?: GroceryRow,
): GroceryOp[] => {
  if (atHome) {
    return [{ type: "use", foods: [key] }];
  }
  if (!done && before?.atHome) {
    return [{ type: "stock", items: [before.atHome] }];
  }
  if (!done) {
    return [
      { type: "tick", items },
      ...(isFood
        ? [
            {
              type: "stock" as const,
              items: [
                {
                  food: key,
                  name: name.slice(0, MAX_ITEM_LENGTH),
                  from: items[0].entry,
                },
              ],
            },
          ]
        : []),
    ];
  }
  const boughtHere = pantry.some(
    ({ food, from }) =>
      food === key && items.some(({ entry }) => entry === from),
  );
  return [
    { type: "untick", items },
    ...(boughtHere ? [{ type: "use" as const, foods: [key] }] : []),
  ];
};
