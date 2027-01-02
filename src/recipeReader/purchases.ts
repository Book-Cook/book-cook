import { isByProduct, isMadeEarlier, withoutLeftover } from "./byProducts";
import type { Aisle } from "./foodList";
import { aisleLike, foodNamed, foodsIn } from "./foods";
import { formatAmount, PLURALS, readQuantity, splitAmount } from "./quantity";
import { words } from "./words";

/** How much of something: a weight, a volume, or a number of `unit`. */
type Amount = {
  kind: string;
  unit: string;
  /** In grams, teaspoons, or as counted. */
  size: number;
};

/** Something to buy for an ingredient line. */
export type Purchase = {
  /** The same for every line that asks for this. */
  key: string;
  name: string;
  aisle: Aisle | "Other";
  /** The one amount, in each way the line gives it: "227g (1 cup)". */
  amounts: Amount[];
};

type Unit = { unit: string; kind: "weight" | "volume"; size: number };

const TSP_ML = 4.92892;

const MEASURES = new Map<string, Unit>();
const measure = (kind: Unit["kind"], size: number, spellings: string): void => {
  const [unit, ...others] = spellings.split(" ");
  for (const spelling of [unit, ...others]) {
    MEASURES.set(spelling, { unit, kind, size });
  }
};
measure("weight", 1, "g gr gram grams");
measure("weight", 1000, "kg kilo kilos kilogram kilograms");
measure("weight", 28.3495, "oz ounce ounces");
measure("weight", 453.592, "lb lbs pound pounds");
measure("volume", 1 / TSP_ML, "ml milliliter milliliters millilitre");
measure("volume", 10 / TSP_ML, "cl");
measure("volume", 100 / TSP_ML, "dl");
measure("volume", 1000 / TSP_ML, "L l liter liters litre litres");
measure("volume", 1, "tsp tsps teaspoon teaspoons");
measure("volume", 3, "tbsp tbsps tbs tablespoon tablespoons");
measure("volume", 48, "cup cups c");
measure("volume", 96, "pint pints pt");
measure("volume", 192, "quart quarts qt");

const METRIC = new Set(["g", "kg", "ml", "cl", "dl", "L"]);

/** Sold or picked by these. Otherwise a number counts the food itself. */
const COUNTED = new Map<string, string>();
for (const one of (
  "clove can jar stick slice piece sprig stalk bunch handful package packet " +
  "head box bag block bottle carton container tub loaf ball rib ear sheet " +
  "knob envelope wedge cartridge"
).split(" ")) {
  COUNTED.set(one, one);
  COUNTED.set(PLURALS[one] ?? `${one}s`, one);
}
COUNTED.set("loaves", "loaf").set("boxes", "box").set("bunches", "bunch");
COUNTED.set("tin", "can").set("tins", "can");
COUNTED.set("pkg", "package").set("packs", "package").set("pack", "package");

/** What is in one of these is one thing to buy. */
const CONTAINERS = new Set("can jar package packet bag box bottle".split(" "));

/** Too little, or too vague, to shop by. */
const VAGUE = new Set(
  "pinch pinches dash dashes drizzle splash splashes drop drops inch inches cm t sprinkle squeeze glug".split(
    " ",
  ),
);

/** Between a number and its unit: "2 heaping cups", "3 large cloves". */
const SIZED = new Set(
  "small medium large big heaping heaped level packed rounded scant generous full good fresh whole".split(
    " ",
  ),
);

/** What each one holds: the brackets of "2 (400g) cans", "1 14-oz can". */
const HOLDS =
  /^\s*(?:\([^()]*\)|\d+(?:\.\d+)?[- ]{0,2}(?:ounce|oz|gram|g|ml|pound|lb|inch|cm)s?\b\.?)/i;

const NEXT_WORD = /^[\s-]*([\p{L}]+)\.?/u;

/** The amount a text starts with, and where what it measures begins. */
const readAmount = (
  text: string,
): { amount?: Amount; end: number } | undefined => {
  const quantity = readQuantity(text);
  if (!quantity) {
    return undefined;
  }
  let value = quantity.max ?? quantity.value;
  let start =
    quantity.end + (HOLDS.exec(text.slice(quantity.end))?.[0].length ?? 0);
  let at = start;
  for (;;) {
    const next = NEXT_WORD.exec(text.slice(at));
    const word = next?.[1].toLowerCase() ?? "";
    at += next?.[0].length ?? 0;
    if (SIZED.has(word)) {
      continue;
    }
    if (word === "dozen") {
      value *= 12;
      start = at;
      continue;
    }
    if (word === "fl") {
      const ounces = NEXT_WORD.exec(text.slice(at))?.[0].length ?? 0;
      return {
        amount: { kind: "volume", unit: "fl oz", size: value * 6 },
        end: at + ounces,
      };
    }
    const known = MEASURES.get(word);
    if (known) {
      const { unit, kind, size } = known;
      return { amount: { kind, unit, size: value * size }, end: at };
    }
    if (VAGUE.has(word)) {
      return { end: at };
    }
    const unit = COUNTED.get(word);
    if (unit) {
      return { amount: { kind: unit, unit, size: value }, end: at };
    }
    // "2 garlic cloves" is the same as "2 cloves garlic".
    const named = text.slice(start).split(/[,;(]/)[0].toLowerCase();
    const after = COUNTED.get(/([a-z]+)\s*$/.exec(named)?.[1] ?? "") ?? "";
    return { amount: { kind: after, unit: after, size: value }, end: start };
  }
};

const isMeasured = (amount: Amount | undefined): boolean =>
  amount?.kind === "weight" || amount?.kind === "volume";

/** "juice of 1 lemon" is one lemon. */
const TAKEN_FROM =
  /^\W*(?:the )?(?:juice|zest|rind|peel)(?: and (?:juice|zest))? (?:of|from) /i;

/** "2g vanilla seeds (from 1 pod)" says what to buy. */
const TAKEN_FROM_COUNT = /\bfrom (?:about )?([~≈]?\s*[\d½¼¾⅓⅔⅛][^()]*)\)/i;

const AND_MORE = /^\s*(?:\+|plus|and|&)\s+(?=[\d½¼¾⅓⅔⅛])/i;

const readLine = (line: string): { amounts: Amount[]; rest: string } => {
  const text = line
    .replace(TAKEN_FROM, "")
    .replace(/^\s*optional\b[^:]{0,30}:\s*/i, "");
  const first = readAmount(text);
  if (!first) {
    return { amounts: [], rest: text };
  }
  let rest = text.slice(first.end);
  const { amount } = first;
  if (!amount) {
    return { amounts: [], rest };
  }
  const source =
    isMeasured(amount) &&
    readAmount(TAKEN_FROM_COUNT.exec(rest)?.[1] ?? "")?.amount;
  if (source && !isMeasured(source)) {
    return { amounts: [source], rest };
  }
  // "1 cup plus 2 tbsp" is one amount.
  const joint = isMeasured(amount) && AND_MORE.exec(rest)?.[0].length;
  const more = joint ? readAmount(rest.slice(joint)) : undefined;
  if (joint && more?.amount?.kind === amount.kind) {
    return {
      amounts: [{ ...amount, size: amount.size + more.amount.size }],
      rest: rest.slice(joint + more.end),
    };
  }
  const { alt, rest: afterAlt } = splitAmount(text);
  const other =
    alt && isMeasured(amount) && !/\b(?:each|per)\b/i.test(alt)
      ? readAmount(alt)?.amount
      : undefined;
  if (other) {
    rest = afterAlt;
  }
  return {
    amounts: other?.unit ? [amount, other] : [amount],
    rest,
  };
};

/** Tablespoons of juice in one. */
const JUICE = new Map([
  ["Lemons", 3],
  ["Limes", 2],
  ["Oranges", 5],
]);

const TBSP_JUICE_G = 15;
const ZEST_G = 6;
const GARLIC_CLOVE_G = 5;
const EGG_G = { "": 50, yolk: 18, white: 30 };

/** Which part of the egg, unless whole ones are in it too. */
const eggPart = (line: string): keyof typeof EGG_G => {
  const parts = line.replace(/\([^()]*\)/g, " ").toLowerCase();
  if (/\beggs?\b(?! (?:yolk|white))/.test(parts)) {
    return "";
  }
  return parts.includes("yolk")
    ? "yolk"
    : parts.includes("white")
      ? "white"
      : "";
};

/** As it is sold: "3 tbsp lemon juice" is a lemon and "18g egg yolk" an egg. */
const asSold = (name: string, amount: Amount, line: string): Amount => {
  const { kind, size } = amount;
  const juice = JUICE.get(name);
  if (juice && kind === "volume") {
    return { kind: "", unit: "", size: size / 3 / juice };
  }
  if (juice && kind === "weight" && /\b(?:juice|zest)\b/i.test(line)) {
    const each = /\bjuice\b/i.test(line) ? juice * TBSP_JUICE_G : ZEST_G;
    return { kind: "", unit: "", size: size / each };
  }
  if (name === "Garlic" && kind === "weight") {
    return { kind: "clove", unit: "clove", size: size / GARLIC_CLOVE_G };
  }
  if (name === "Eggs" && (kind === "weight" || kind === "")) {
    const part = eggPart(line);
    return {
      kind: part,
      unit: "",
      size:
        kind === "weight" ? Math.max(1, Math.round(size / EGG_G[part])) : size,
    };
  }
  return amount;
};

const capitalised = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

const withoutAsides = (text: string): string => {
  const next = text.replace(/\([^()]*\)/g, " ");
  return next === text ? text.replace(/\(.*|[)*]/g, " ") : withoutAsides(next);
};

/**
 * The line's own words for what it is, without how to prepare it. With no
 * amount, commas may be listing things: "lettuce, tomato and salsa".
 */
const nameIn = (rest: string, isList: boolean): string =>
  withoutAsides(rest)
    .split(
      isList
        ? /,?\s(?:for|to taste|to serve|optional)\b/i
        : /[,;]|\s(?:for|to taste|to serve|plus|optional)\b/i,
    )[0]
    .replace(/^[\s.:-]*(?:of\s+)?/i, "")
    .replace(/\s+/g, " ")
    .trim();

/** A whole paragraph may be written as an ingredient. */
const MAX_KEY = 150;

const asWritten = (line: string): Purchase => {
  const { amounts, rest } = readLine(line);
  const name = capitalised(nameIn(rest, amounts.length === 0) || line.trim());
  const key = words(name)
    .map(({ word }) => word)
    .join(" ");
  return {
    key: `other:${key || name}`.slice(0, MAX_KEY),
    name,
    aisle: aisleLike(name) ?? "Other",
    amounts,
  };
};

/**
 * What to buy for an ingredient line. Lines naming no food known here are kept
 * in their own words, so nothing goes missing from a shopping list.
 */
export const purchasesIn = (text: string): Purchase[] => {
  const remark = /^\s*\(([^()]*)\)\s*$/.exec(text)?.[1];
  const line = withoutLeftover(remark ?? text);
  // "For the sauce:" is a heading.
  if (/:\W*$/.test(line)) {
    return [];
  }
  if (isMadeEarlier(line)) {
    return [{ ...asWritten(line), aisle: "Tap" }];
  }
  const foods = foodsIn(line);
  const { amounts } = readLine(line);
  if (foods.length === 0) {
    const made = isByProduct(asWritten(text).name);
    return remark === undefined
      ? [{ ...asWritten(line), ...(made && { aisle: "Tap" }) }]
      : [];
  }
  // "1 can tomatoes and green chilies", but not "1 can each".
  if (
    foods.length > 1 &&
    CONTAINERS.has(amounts[0]?.unit) &&
    !/\beach\b/i.test(line)
  ) {
    return [{ ...asWritten(line), aisle: foods[0].aisle }];
  }
  return foods.map(({ name, aisle }) => ({
    key: name,
    name,
    aisle,
    // "1 tsp salt and pepper" doesn't say how much of each.
    amounts:
      foods.length === 1
        ? amounts.map((amount) => asSold(name, amount, line))
        : [],
  }));
};

/** What someone typed as one thing to buy, still in their own words. */
export const purchaseTyped = (text: string): Purchase => {
  const written = asWritten(text);
  const foods = foodsIn(text);
  const food =
    foodNamed(written.name) ?? (foods.length === 1 ? foods[0] : undefined);
  return food ? { ...written, key: food.name, aisle: food.aisle } : written;
};

const isRound = (value: number): boolean =>
  !formatAmount(value, true).includes(".");

const withUnit = (value: number, unit: string, asFraction: boolean): string => {
  const shown = formatAmount(value, asFraction);
  const isMany = value > 1.01;
  return METRIC.has(unit)
    ? `${shown}${unit}`
    : `${shown} ${(isMany && unit !== "oz" && PLURALS[unit]) || unit}`;
};

const formatMeasure = (amounts: Amount[]): string => {
  const [{ kind, unit }] = amounts;
  const total = amounts.reduce((sum, { size }) => sum + size, 0);
  const isOneUnit = amounts.every((amount) => amount.unit === unit);
  // Small units add up to larger ones; the rest stay as the recipe has them.
  const addsUp = ["g", "ml", "tsp", "tbsp", "oz"].includes(unit);
  if (isOneUnit && (!addsUp || (amounts.length === 1 && total < 1000))) {
    const size =
      unit === "fl oz" ? 6 : (MEASURES.get(unit.toLowerCase())?.size ?? 1);
    return withUnit(total / size, unit, !METRIC.has(unit));
  }
  if (amounts.some((amount) => METRIC.has(amount.unit))) {
    const small = Math.round(kind === "weight" ? total : total * TSP_ML);
    const [low, high] = kind === "weight" ? ["g", "kg"] : ["ml", "L"];
    return small >= 1000
      ? `${Math.round(small / 10) / 100}${high}`
      : `${small || 1}${low}`;
  }
  if (kind === "weight") {
    const pounds = total / 453.592;
    return pounds >= 0.99 && isRound(pounds)
      ? withUnit(pounds, "lb", true)
      : withUnit(total / 28.3495, "oz", true);
  }
  const cups = total / 48;
  if (cups >= 0.24 && (isRound(cups) || cups >= 1)) {
    return withUnit(cups, "cup", true);
  }
  return total >= 2.99 && Math.abs(((total / 1.5) % 1) - 0.5) > 0.49
    ? withUnit(total / 3, "tbsp", true)
    : withUnit(total, "tsp", true);
};

const formatCount = (amounts: Amount[]): string => {
  const total = amounts.reduce((sum, { size }) => sum + size, 0);
  const [{ unit }] = amounts;
  // Half an onion is still an onion to buy.
  const count = Math.ceil(total - 0.01);
  const name = count > 1 ? (PLURALS[unit] ?? `${unit}s`) : unit;
  return unit ? `${count} ${name}` : String(count);
};

/**
 * One amount to buy for several needs: "3", "1½ cups", or "2 cloves + 1 head"
 * when they can't be added. Empty when none of them says how much.
 */
export const totalToBuy = (
  needs: { amounts: Amount[]; factor: number }[],
): string => {
  const frequency = new Map<string, number>();
  for (const { amounts } of needs) {
    for (const kind of new Set(amounts.map((amount) => amount.kind))) {
      frequency.set(kind, (frequency.get(kind) ?? 0) + 1);
    }
  }
  const often = (amount: Amount): number => frequency.get(amount.kind) ?? 0;
  const byKind = new Map<string, Amount[]>();
  for (const { amounts, factor } of needs) {
    if (amounts.length > 0) {
      // Of "227g (1 cup)", whichever adds up with the most others.
      const best = amounts.reduce((a, b) => (often(b) > often(a) ? b : a));
      byKind.set(best.kind, [
        ...(byKind.get(best.kind) ?? []),
        { ...best, size: best.size * factor },
      ]);
    }
  }
  // Yolks and whites come out of the same eggs.
  const separated = ["yolk", "white"].map((kind) => {
    const size = (byKind.get(kind) ?? []).reduce((sum, a) => sum + a.size, 0);
    byKind.delete(kind);
    return size;
  });
  const eggs = Math.max(...separated);
  if (eggs > 0) {
    byKind.set("", [
      ...(byKind.get("") ?? []),
      { kind: "", unit: "", size: eggs },
    ]);
  }
  return [...byKind.values()]
    .map((same) =>
      isMeasured(same[0]) ? formatMeasure(same) : formatCount(same),
    )
    .join(" + ");
};
