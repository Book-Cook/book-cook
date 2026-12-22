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
  String(value >= 100 ? Math.round(value) : Math.round(value * 10) / 10);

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

const LARGE = new Set(["kg", "l", "litre", "litres", "liter", "liters"]);

/** A scaled-up 1000g reads as 1kg, as a cook would write it. */
const LARGER_UNIT: Record<string, string> = {
  g: "kg",
  gr: "kg",
  gram: "kg",
  grams: "kg",
  ml: "l",
};

/** Kilos and litres keep the grams a rounded "1.4kg" would lose. */
const formatLarge = (value: number) => String(Math.round(value * 100) / 100);

/**
 * The line with its leading amount multiplied. Lines without one ("salt to
 * taste") and an unscaled recipe come back exactly as written.
 */
const scaleFirst = (line: string, factor: number): string => {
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
  const format = (value: number) =>
    rollOver || LARGE.has(quantity.unit ?? "")
      ? formatLarge(value * size)
      : formatAmount(value * size, asFraction);
  const low = format(quantity.value);
  const amount =
    quantity.max === undefined ? low : `${low}–${format(quantity.max)}`;
  const resized = rollOver
    ? replaceUnit(line, quantity, larger === "l" ? "L" : larger)
    : fitUnit(line, quantity, (quantity.max ?? quantity.value) * factor);
  return (
    resized.slice(0, quantity.start) + amount + resized.slice(quantity.end)
  );
};

/** "1 cup plus 2 tbsp flour": the second amount of one ingredient. */
const SECOND_AMOUNT = /^\s*[\p{L}.]+\s+(?:\+|plus|and)\s+(?=[\d½⅓⅔¼¾⅛])/iu;

/** The line at another size; "1 cup plus 2 tbsp" scales both amounts. */
export const scaleLine = (line: string, factor: number): string => {
  const quantity = factor === 1 ? null : readQuantity(line);
  const joined =
    quantity && SECOND_AMOUNT.exec(line.slice(quantity.end))?.[0].length;
  if (!quantity || !joined) {
    return scaleFirst(line, factor);
  }
  const at = quantity.end + joined;
  return (
    scaleFirst(line.slice(0, at), factor) + scaleFirst(line.slice(at), factor)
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

const TRAILING =
  /^(\D[^:]{0,80}?)(?:\s*[:—]|\s+[–-])\s*(?=[~≈\d½⅓⅔¼¾⅛]|about\s|approx)(.+)$/iu;

/** Numbers that are settings, not amounts: "175°F", "2:30", "35%". */
const SETTING = /^\s*(?:[°%:]|[CF]\b|deg)/;

/**
 * "Water: 300g" and "Elderflower — 0.4 g" rewritten amount first, so every
 * ingredient reads and scales the same way. Other lines come back unchanged.
 */
export const amountFirst = (line: string): string => {
  const found = readQuantity(line) ? null : TRAILING.exec(line);
  const quantity = found && readQuantity(found[2]);
  if (!found || !quantity || SETTING.test(found[2].slice(quantity.end))) {
    return line;
  }
  const name = found[1].trim();
  const { amount, alt, rest } = splitAmount(found[2]);
  const altQuantity = alt ? readQuantity(alt) : null;
  // "(8 oz)" is the amount again; "(70% cocoa)" describes the ingredient.
  const isAmount =
    alt && altQuantity && !SETTING.test(alt.slice(altQuantity.end));
  const lead = isAmount ? `${amount} (${alt})` : amount;
  const aside = `${alt && !isAmount ? `(${alt}) ` : ""}${rest.trim()}`.trim();
  // "Eggplant: 2 large (600g)" is 2 large eggplant.
  const size = /^(\p{L}+)\s*(\(.*)?$/u.exec(aside);
  if (size) {
    return [lead, size[1], name, size[2]].filter(Boolean).join(" ");
  }
  const extra = aside.replace(/^[\s,;]+/, "");
  const joint = extra === "" ? "" : extra.startsWith("(") ? " " : ", ";
  return `${lead} ${name}${joint}${extra}`;
};

/** Bought whole, so "2 (400g) cans" doubles to 4 cans that are still 400g. */
const CONTAINERS = new Set(
  "can cans tin tins jar jars package packages packet packets stick sticks".split(
    " ",
  ),
);

const MEASURED = new RegExp(
  `(?:\\d[\\d,.]*(?:\\s*/\\s*\\d+)?\\s*[½⅓⅔¼¾⅛⅜⅝⅞]?|[½⅓⅔¼¾⅛⅜⅝⅞])(?:(?:\\s*[a-z]{1,2})?\\s*[-–—]\\s*\\d[\\d,.]*)?\\s*(?:${[
    ...MEASURES,
  ]
    .filter((unit) => !CONTAINERS.has(unit))
    .sort((a, b) => b.length - a.length)
    .join("|")})(?![\\p{L}])`,
  "giu",
);

/** Text states an amount, such as the "550g" in "simmer in 550g milk". */
export const hasMeasure = (text: string): boolean =>
  text.search(MEASURED) !== -1;

/** "380g–480g" carries its unit twice, so each end is scaled on its own. */
const scaleRange = (measure: string, factor: number): string => {
  const ends = /^([\d,.]+\s*[a-z]+)(\s*[-–—]\s*)(.+)$/i.exec(measure);
  return ends
    ? scaleLine(ends[1], factor) + ends[2] + scaleLine(ends[3], factor)
    : scaleLine(measure, factor);
};

/** The parts of an ingredient line at a size, bracketed amounts included. */
export const ingredientAt = (line: string, factor: number) => {
  const { amount, alt, rest } = splitAmount(scaleLine(line, factor));
  const unit = readQuantity(line)?.unit;
  if (
    factor === 1 ||
    unit === undefined ||
    !MEASURES.has(unit) ||
    CONTAINERS.has(unit)
  ) {
    return { amount, alt, rest };
  }
  return {
    amount,
    alt: scaleLine(alt, factor),
    rest: rest.replace(/\([^()]*\)/g, (aside) =>
      /\b(?:each|per)\b/i.test(aside)
        ? aside
        : aside.replace(MEASURED, (measure) => scaleRange(measure, factor)),
    ),
  };
};
