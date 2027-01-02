import { type Purchase, purchaseTyped } from "./purchases";

export const PLACES = ["Fridge", "Freezer", "Cupboard"] as const;

/** Where food is kept at home, as opposed to the aisle it is sold in. */
export type Place = (typeof PLACES)[number];

const BY_AISLE: Record<Purchase["aisle"], Place> = {
  Produce: "Fridge",
  "Meat & fish": "Fridge",
  "Dairy & eggs": "Fridge",
  Frozen: "Freezer",
  Bakery: "Cupboard",
  Cupboard: "Cupboard",
  Baking: "Cupboard",
  Spices: "Cupboard",
  Drinks: "Cupboard",
  Tap: "Cupboard",
  Other: "Cupboard",
};

/** Kept elsewhere than the rest of their aisle. Jars count as opened. */
const EXCEPTIONS: Record<Place, string> = {
  Fridge: `
    Giardiniera, Pizza sauce, Shrimp paste, Thai chili paste, Lard,
    Oyster sauce, Hoisin sauce, Teriyaki sauce, Ponzu, Chili garlic sauce,
    Sweet chili sauce, Yuzu juice, Yuzu kosho, Sambal oelek, Gochujang, Doubanjiang, Miso paste,
    White miso, Red miso, Harissa, Red curry paste, Green curry paste,
    Tamarind paste, Taco sauce, BBQ sauce, Peanut sauce, Ketchup, Mayonnaise,
    Vegan mayonnaise, Dijon mustard, Whole grain mustard, Yellow mustard,
    English mustard, Mustard, Horseradish, Ranch dressing,
    Blue cheese dressing, Italian dressing, Pesto, Salsa, Salsa verde,
    Pico de gallo, Relish, Pickles, Pickled jalapeños, Capers, Olives,
    Black olives, Green olives, Kalamata olives, Roasted red peppers,
    Tortellini, Egg roll wrappers, Wonton wrappers, Aburaage, Umeboshi,
    Kimchi, Sauerkraut, Maple syrup, Strawberry jam, Raspberry jam,
    Apricot jam, Orange marmalade, Applesauce, Pizza dough,
    Sourdough starter, Orange juice, Apple juice, Apple cider,
    Pineapple juice, Cranberry juice, Pomegranate juice, Tomato juice,
    Cold brew coffee, Simple syrup`,
  Freezer: "Udon noodles, Ice",
  Cupboard: `
    Garlic, Onions, White onions, Red onions, Shallots, Pearl onions, Potatoes,
    Russet potatoes, Red potatoes, Baby potatoes, Sweet potatoes,
    Butternut squash, Acorn squash, Spaghetti squash, Kabocha squash, Pumpkin,
    Tomatoes, Plum tomatoes, Cherry tomatoes, Avocados, Bananas, Plantains,
    Ghee`,
};

let exceptions: Map<string, Place> | undefined;

const getExceptions = (): Map<string, Place> =>
  (exceptions ??= new Map(
    PLACES.flatMap((place) =>
      EXCEPTIONS[place]
        .split(",")
        .map((name): [string, Place] => [name.trim(), place]),
    ),
  ));

/** Where most people keep it. */
export const placeFor = (name: string): Place => {
  if (/\bfrozen\b/i.test(name)) {
    return "Freezer";
  }
  if (/\b(?:left[- ]?overs?|cooked)\b/i.test(name)) {
    return "Fridge";
  }
  if (/\b(?:canned|tinned|dried)\b/i.test(name)) {
    return "Cupboard";
  }
  const { key, aisle } = purchaseTyped(name);
  return getExceptions().get(key) ?? BY_AISLE[aisle];
};

const HOUSEHOLD =
  /\b(?:towels?|foil|cling film|(?:plastic|saran) wrap|(?:parchment|toilet|baking|wax) paper|soap|detergent|shampoo|conditioner|tooth(?:paste|brush|brushes|picks?)|tissues?|napkins?|sponges?$|batter(?:y|ies)|bleach|diapers?|nappies|wipes|deodorant|candles?|light ?bulbs?|razors?|floss|lotion|sunscreen|vitamins?|ibuprofen|litter|(?:cat|dog|pet) (?:food|treats)|ziploc|(?:trash|garbage|bin|freezer|sandwich) bags?|bin liners?|cleaner|laundry|dishwasher|skewers?|charcoal|coffee filters?|tampons?)\b/i;

/** "Paper towels": on the shopping list, but not food. */
export const isHousehold = (text: string): boolean => HOUSEHOLD.test(text);
