import { tokenize, touching } from "./tokens";

/** The amount an ingredient line starts with: "1½", "2-3", "500" in "500g". */
export type Quantity = {
  start: number;
  end: number;
  value: number;
  max?: number;
  fraction: boolean;
  /** The word straight after the amount, when there is one. */
  unit?: string;
};

/** "~", "about" and the like before an amount: "~2.5g yeast". */
const APPROXIMATE =
  /^\s*(?:[~≈]|(?:about|around|roughly|approx\.?|approximately)\s)\s*/i;

/** Read leading amounts only; a number later in the line ("a 400g can") is not how much to use. */
export const readQuantity = (line: string): Quantity | null => {
  const from = APPROXIMATE.exec(line)?.[0].length ?? 0;
  const tokens = tokenize(line).filter(({ start }) => start >= from);
  const first = tokens[0];
  if (first?.type !== "number" || !touching(line, from, first.start)) {
    return null;
  }
  let last = first;
  let max: number | undefined;
  const dash = tokens[1];
  const second = tokens[2];
  const isRange =
    (dash?.type === "dash" || (dash?.type === "word" && dash.text === "to")) &&
    second?.type === "number";
  if (isRange) {
    max = second.value;
    last = second;
  }
  const after = tokens[isRange ? 3 : 1];
  return {
    start: first.start,
    end: last.end,
    value: first.value,
    max,
    fraction: first.fraction || (isRange && second.fraction),
    unit:
      after?.type === "word" && touching(line, last.end, after.start)
        ? after.text
        : undefined,
  };
};

const METRIC = new Set([
  "g",
  "gr",
  "gram",
  "grams",
  "kg",
  "ml",
  "l",
  "cl",
  "dl",
  "litre",
  "litres",
  "liter",
  "liters",
]);

const GLYPHS: [number, string][] = [
  [1 / 8, "⅛"],
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [3 / 8, "⅜"],
  [1 / 2, "½"],
  [5 / 8, "⅝"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
  [7 / 8, "⅞"],
];

const trimDecimal = (value: number) =>
  value >= 10 ? String(Math.round(value)) : String(Math.round(value * 10) / 10);

/** Kitchen fractions for cups and spoons; plain numbers for grams and anything large. */
export const formatAmount = (value: number, asFraction: boolean): string => {
  if (Number.isInteger(value) || !asFraction || value >= 10) {
    return trimDecimal(value);
  }
  const whole = Math.floor(value);
  const rest = value - whole;
  const [glyphValue, glyph] = GLYPHS.reduce((best, entry) =>
    Math.abs(entry[0] - rest) < Math.abs(best[0] - rest) ? entry : best,
  );
  if (rest < 1 / 16) {
    return String(whole);
  }
  if (rest > 15 / 16) {
    return String(whole + 1);
  }
  if (Math.abs(glyphValue - rest) > 0.05) {
    return trimDecimal(value);
  }
  return whole > 0 ? `${whole}${glyph}` : glyph;
};

// Units that read wrongly once an amount crosses one: "2 cup", "½ cups".
const PLURALS: Record<string, string> = {
  cup: "cups",
  tablespoon: "tablespoons",
  teaspoon: "teaspoons",
  clove: "cloves",
  can: "cans",
  tin: "tins",
  jar: "jars",
  pinch: "pinches",
  dash: "dashes",
  stick: "sticks",
  slice: "slices",
  piece: "pieces",
  sprig: "sprigs",
  stalk: "stalks",
  bunch: "bunches",
  handful: "handfuls",
  pound: "pounds",
  ounce: "ounces",
  package: "packages",
  packet: "packets",
  head: "heads",
  egg: "eggs",
};
const SINGULARS = Object.fromEntries(
  Object.entries(PLURALS).map(([one, many]) => [many, one]),
);

const replaceUnit = (line: string, quantity: Quantity, replacement: string) => {
  const unit = quantity.unit ?? "";
  const at = line.toLowerCase().indexOf(unit, quantity.end);
  return line.slice(0, at) + replacement + line.slice(at + unit.length);
};

const fitUnit = (line: string, quantity: Quantity, scaled: number) => {
  const unit = quantity.unit;
  if (!unit) {
    return line;
  }
  const replacement =
    scaled > 1 && quantity.value <= 1
      ? PLURALS[unit]
      : scaled <= 1 && quantity.value > 1
        ? SINGULARS[unit]
        : undefined;
  return replacement ? replaceUnit(line, quantity, replacement) : line;
};

/** A scaled-up 1000g reads as 1kg, as a cook would write it. */
const LARGER_UNIT: Record<string, string> = {
  g: "kg",
  gr: "kg",
  gram: "kg",
  grams: "kg",
  ml: "l",
};

/**
 * The line with its leading amount multiplied. Lines without one ("salt to
 * taste") and an unscaled recipe come back exactly as written.
 */
export const scaleLine = (line: string, factor: number): string => {
  const quantity = factor === 1 ? null : readQuantity(line);
  if (!quantity) {
    return line;
  }
  const larger = LARGER_UNIT[quantity.unit ?? ""];
  const rollOver = larger !== undefined && quantity.value * factor >= 1000;
  const size = rollOver ? factor / 1000 : factor;
  const asFraction =
    quantity.fraction ||
    (!METRIC.has(quantity.unit ?? "") && quantity.value < 10);
  const low = formatAmount(quantity.value * size, asFraction);
  const amount =
    quantity.max === undefined
      ? low
      : `${low}–${formatAmount(quantity.max * size, asFraction)}`;
  const resized = rollOver
    ? replaceUnit(line, quantity, larger === "l" ? "L" : larger)
    : fitUnit(line, quantity, (quantity.max ?? quantity.value) * factor);
  return (
    resized.slice(0, quantity.start) + amount + resized.slice(quantity.end)
  );
};

/** Measures, so "2 tbsp" reads as the amount and "2 onions" as a count. */
const MEASURES = new Set([
  ...METRIC,
  "cup",
  "cups",
  "c",
  "tablespoon",
  "tablespoons",
  "tbsp",
  "tbs",
  "teaspoon",
  "teaspoons",
  "tsp",
  "oz",
  "ounce",
  "ounces",
  "lb",
  "lbs",
  "pound",
  "pounds",
  "pinch",
  "pinches",
  "dash",
  "dashes",
  "can",
  "cans",
  "tin",
  "tins",
  "jar",
  "jars",
  "stick",
  "sticks",
  "handful",
  "handfuls",
  "bunch",
  "bunches",
  "package",
  "packages",
  "packet",
  "packets",
  "qt",
  "pt",
]);

/**
 * Splits a line into its amount ("200g", "1½ cups") and the rest, for an
 * aligned list. A bracketed second measure straight after the amount
 * ("10g (2 tsp) salt") is kept apart as `alt`.
 */
export const splitAmount = (line: string) => {
  const quantity = readQuantity(line);
  if (!quantity) {
    return { amount: "", alt: "", rest: line };
  }
  const unit = tokenize(line).find(
    (token) => token.type === "word" && token.start >= quantity.end,
  );
  const end =
    unit && quantity.unit && MEASURES.has(quantity.unit)
      ? unit.end
      : quantity.end;
  const rest = line.slice(end).replace(/^[\s.]*(?:of\s+)?/i, "");
  const aside = /^\(([^()]*\d[^()]*)\)\s*/.exec(rest);
  return {
    amount: line.slice(0, end).trim().replace(APPROXIMATE, "~"),
    alt: aside ? aside[1].trim() : "",
    rest: aside ? rest.slice(aside[0].length) : rest,
  };
};
