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

/** "6-year aged vinegar", "70% dark chocolate" and "00 flour": which one. */
const IN_NAME = /^\s*(?:\d+-(?:year|month|week|day)s?\b|\d+ ?%|00\b)/i;

/** Read leading amounts only; a number later in the line ("a 400g can") is not how much to use. */
export const readQuantity = (line: string): Quantity | null => {
  const from = APPROXIMATE.exec(line)?.[0].length ?? 0;
  const tokens = tokenize(line).filter(({ start }) => start >= from);
  const first = tokens[0];
  if (
    first?.type !== "number" ||
    !touching(line, from, first.start) ||
    IN_NAME.test(line)
  ) {
    return null;
  }
  let last = first;
  let max: number | undefined;
  const dash = tokens[1];
  const second = tokens[2];
  const isRange =
    (dash?.type === "dash" ||
      (dash?.type === "word" && /^(?:to|or)$/.test(dash.text))) &&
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
  [1 / 16, "1/16"],
  [1 / 8, "⅛"],
  [1 / 6, "⅙"],
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [3 / 8, "⅜"],
  [1 / 2, "½"],
  [5 / 8, "⅝"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
  [7 / 8, "⅞"],
];

/** Under 1 the second decimal matters: half of 0.5g agar is 0.25g. */
const trimDecimal = (value: number) => {
  const places = value >= 100 ? 1 : value >= 1 ? 10 : 100;
  return String(Math.round(value * places) / places);
};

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
  if (whole > 0 && rest < 1 / 12) {
    return String(whole);
  }
  if (rest > 15 / 16) {
    return String(whole + 1);
  }
  if (Math.abs(glyphValue - rest) > (whole > 0 ? 0.05 : rest * 0.05)) {
    return trimDecimal(value);
  }
  return whole > 0 ? `${whole}${glyph}` : glyph;
};

// Units that read wrongly once an amount crosses one: "2 cup", "½ cups".
export const PLURALS: Record<string, string> = {
  gram: "grams",
  litre: "litres",
  liter: "liters",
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
  quart: "quarts",
  pint: "pints",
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
  "quart",
  "quarts",
  "pt",
  "pint",
  "pints",
]);

/** An amount with a measure and what follows it, or null for a bare count. */
const splitMeasure = (line: string) => {
  const quantity = readQuantity(line);
  if (!quantity?.unit || !MEASURES.has(quantity.unit)) {
    return null;
  }
  const end = line.toLowerCase().indexOf(quantity.unit, quantity.end);
  const at = end + quantity.unit.length;
  return {
    amount: line.slice(0, at).trim(),
    rest: line.slice(at).replace(/^[\s.]*(?:of\s+)?/i, ""),
  };
};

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
  const shown = line.slice(0, end).trim().replace(APPROXIMATE, "~");
  const rest = line.slice(end).replace(/^[\s.]*(?:of\s+)?/i, "");
  const slash = /^\/\s*/.exec(rest);
  if (slash) {
    // "100g / 1 stick butter" gives the same amount twice.
    const other = splitMeasure(rest.slice(slash[0].length));
    if (other) {
      return { amount: shown, alt: other.amount, rest: other.rest };
    }
  }
  const aside = /^\(([^()]*\d[^()]*)\)\s*/.exec(rest);
  return {
    amount: shown,
    alt: aside ? aside[1].trim() : "",
    rest: aside ? rest.slice(aside[0].length) : rest,
  };
};

const TRAILING =
  /^([^:]{1,80}?)(?:\s*[:—]|\s+[–-])\s*(?=[~≈\d½⅓⅔¼¾⅛]|about\s|approx)(.+)$/iu;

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
  // "[T-4:00] Roast the wings" is a time.
  if (/[[(][^\])]*$/.test(name)) {
    return line;
  }
  if (/^optional$/i.test(name)) {
    return `${found[2].trim()}, optional`;
  }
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

export type Span = { start: number; end: number };

/**
 * Every amount with a measure in a text: "550g", "2-3 tbsp", "1 1/2 cups".
 * Sizes joined to their noun ("a 1-cup scoop") and temperatures are not.
 */
export const measuresIn = (text: string): Span[] => {
  const tokens = tokenize(text);
  const found: Span[] = [];
  let at = 0;
  while (at < tokens.length) {
    const first = tokens[at];
    const quantity =
      first.type === "number" ? readQuantity(text.slice(first.start)) : null;
    if (!quantity) {
      at += 1;
      continue;
    }
    const end = first.start + quantity.end;
    const unit = tokens.find(({ start }) => start >= end);
    const name = quantity.unit ?? "";
    const isMeasure =
      (MEASURES.has(name) || name === "fl") &&
      !CONTAINERS.has(name) &&
      // "200 C" is an oven, "2 c" is cups.
      !(name === "c" && quantity.value >= 20);
    if (unit && isMeasure) {
      found.push({ start: first.start, end: unit.end });
    }
    at = tokens.findIndex(({ start }) => start >= end);
    if (at === -1) {
      break;
    }
  }
  return found;
};

const scaleMeasures = (text: string, factor: number): string => {
  let at = 0;
  let scaled = "";
  for (const { start, end } of measuresIn(text)) {
    scaled += text.slice(at, start) + scaleLine(text.slice(start, end), factor);
    at = end;
  }
  return scaled + text.slice(at);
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
      /\b(?:each|per)\b/i.test(aside) ? aside : scaleMeasures(aside, factor),
    ),
  };
};
