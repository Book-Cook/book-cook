import { FOODS, HERBS } from "./foodList";
import type { Aisle } from "./foodList";
import { NOT_NAMES } from "./ingredients";
import { readQuantity } from "./quantity";
import { words } from "./words";

export type Food = { name: string; aisle: Aisle };

type Entry = Food & { dried?: string; counted?: boolean };
type Match = { entry: Entry; states: string[] };
type Context = { all: string[]; unit?: string; counted: boolean };

const setOf = (list: string): Set<string> =>
  new Set(words(list).map(({ word }) => word));

/** Changes what you would buy, so it is dealt with rather than ignored. */
const STATES = setOf("dried dry ground powdered powder frozen canned can tin");

/** How a food is cut, sized, sold or made, on top of what cook mode skips. */
const DESCRIBES = setOf(`
  one two three four five six seven eight nine ten each more additional of
  thick thin cut wedge chunk strip matchstick baton ring round cube
  bite sized size inch cm thumb lg torn crumbled shaved julienned
  sifted squeezed pressed pitted seeded deseeded stemmed cored juiced washed
  cleaned deveined picked scrubbed husked shelled hulled mashed
  cracked toasted roasted sauteed caramelized steamed grilled uncooked
  boiled brewed chilled lukewarm cooled thawed defrosted soft
  tender juicy lean trimmed fine finely coarse coarsely
  lengthwise lengthways crosswise diagonally
  good quality best high premium pure natural real regular
  favorite favourite homemade store bought prepared
  unbleached bleached low reduced less sodium fat free nonfat salted
  unsweetened sweetened full light very scant generous loose loosely
  firmly tightly lightly gently leaf stem spear floret bag box bottle carton
  container tub pot pack jarred sachet envelope block brick wheel ball sheet
  drizzle splash drop knob glug squeeze
  lbs ear fire serving x miniature pint tube
  king arthur diamond crystal mccormick gourmet morton hellmann knorr quaker
  ghirardelli simply nature kerrygold
  european aged aop dop pdo smooth rendered clarified tart uniform
  micro planed microplaned proof smoke point temp well year first draw
  iodized non unflavored unflavoured cap skin
  quart milliliter millilitre bulb plump tiny imported fruity blanched
  unblemished flavorful snipped slivered so smaller larger jumbo bottled
  precooked dozen
`);

const FRESH = setOf(`
  fresh freshly sprig bunch leaf handful chopped minced torn picked stem piece
  grated peeled sliced knob inch cm thumb slice shredded garnish serve serving
`);

/** From here on it is what the food is for, or what it comes with. */
const TAIL = setOf(
  "for to plus with in on from at about into as if until divided optional per such",
);

/** Left hanging in "white or yellow onion", "vanilla or plain yogurt". */
const COLOURS = setOf(
  "red white yellow green brown black dark cane raw vanilla",
);

const plainText = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’‘]/g, "'")
    .toLowerCase()
    .replace(/\bchill?(?:ies|ie|is|es|i|e)\b/g, "chili")
    .replace(/\byoghurt/g, "yogurt");

// "cookies" reduces to "cooky", so "cookie" has to as well.
const wordsOf = (text: string): string[] =>
  words(text).map(({ word }) => word.replace(/ie$/, "y"));

type Index = {
  wordings: Map<string, Entry>;
  names: Map<string, Food>;
  longest: number;
};

const buildIndex = (): Index => {
  const wordings = new Map<string, Entry>();
  const names = new Map<string, Food>();
  let longest = 0;
  const add = (aisle: Aisle, list: string): void => {
    for (const line of list.trim().split("\n")) {
      const [name, rest] = line.split(":");
      names.set(wordsOf(plainText(name)).join(" "), { name, aisle });
      const [spellings, dried] = rest.split("=");
      for (const wording of spellings.split(",")) {
        const key = wordsOf(plainText(wording));
        longest = Math.max(longest, key.length);
        wordings.set(key.join(" "), {
          name,
          aisle,
          dried: dried?.trim(),
          counted: /[#~]/.test(wording) ? wording.includes("#") : undefined,
        });
      }
    }
  };
  for (const [aisle, list] of Object.entries(FOODS)) {
    add(aisle as Aisle, list);
  }
  add("Produce", HERBS);
  return { wordings, names, longest };
};

// Built on first use, so pages that never ask don't pay for it.
let index: Index | undefined;
const getIndex = (): Index => (index ??= buildIndex());

const isAside = (word: string): boolean =>
  !STATES.has(word) &&
  (DESCRIBES.has(word) || NOT_NAMES.has(word) || /^\d+$/.test(word));

const findFood = (found: string[]): Match | undefined => {
  const { wordings, longest } = getIndex();
  for (let length = Math.min(longest, found.length); length > 0; length--) {
    for (let at = 0; at + length <= found.length; at++) {
      const entry = wordings.get(found.slice(at, at + length).join(" "));
      if (!entry) {
        continue;
      }
      const others = [...found.slice(0, at), ...found.slice(at + length)];
      if (others.every((word) => isAside(word) || STATES.has(word))) {
        return { entry, states: others.filter((word) => STATES.has(word)) };
      }
    }
  }
  return undefined;
};

/**
 * The food these words name. Every word has to be part of the food or a known
 * way of describing it: "cashew cream" is not cream.
 */
const match = (found: string[]): Match | undefined =>
  findFood(found) ??
  // "neutral high smoke point oil". Egg free noodles are not egg noodles.
  findFood(found.filter((word) => word === "free" || !isAside(word)));

/**
 * The aisle of something not known by name, if it is a kind of something that
 * is: "scorpion hot sauce" is beside the hot sauce.
 */
export const aisleLike = (name: string): Aisle | undefined => {
  const { wordings, longest } = getIndex();
  for (const part of plainText(name).split(/ (?:and|or) |[&+/,]/)) {
    const found = wordsOf(part).slice(-longest);
    const known = found
      .map((_, at) => wordings.get(found.slice(at).join(" ")))
      .find((entry) => entry && entry.counted === undefined && !entry.dried);
    if (known && known.aisle !== "Tap") {
      return known.aisle;
    }
  }
  return undefined;
};

/** Which one to buy: fresh, dried, frozen or canned. */
const settle = (
  { entry, states }: Match,
  { all, unit = "", counted }: Context,
): Food | undefined => {
  const has = (...options: string[]): boolean =>
    options.some((option) => states.includes(option));
  const { name, aisle, dried } = entry;
  const isDry = has("dry", "dried", "ground", "powder", "powdered");
  const isPerishable = aisle === "Produce" || aisle === "Meat & fish";

  if (entry.counted !== undefined && entry.counted !== counted) {
    return undefined;
  }
  if (isPerishable && has("frozen")) {
    return { name: `Frozen ${name.toLowerCase()}`, aisle: "Frozen" };
  }
  if (dried) {
    if (isDry) {
      return { name: dried, aisle: "Spices" };
    }
    if (all.some((word) => FRESH.has(word))) {
      return { name, aisle };
    }
    if (/^(?:t|tsps?|teaspoons?)\b/.test(unit)) {
      return { name: dried, aisle: "Spices" };
    }
    // "2 tbsp basil", or just "basil", could be either.
    return (unit || counted) && !/^(?:tb|tablespoon)/.test(unit)
      ? { name, aisle }
      : undefined;
  }
  if (isPerishable && has("can", "canned", "tin")) {
    return { name: `Canned ${name.toLowerCase()}`, aisle: "Cupboard" };
  }
  const canBeDry =
    aisle === "Spices" ||
    (aisle === "Cupboard" && !has("ground", "powder", "powdered"));
  return isDry && !canBeDry ? undefined : { name, aisle };
};

/** "chicken or vegetable broth" means chicken broth, not chicken. */
const withSharedEnding = (
  part: string[],
  next: string[] | undefined,
): string[] => {
  if (!next || part.some((word) => next.includes(word))) {
    return part;
  }
  // "grated or crumbled Stilton cheese" isn't just any grated cheese.
  const most = part.every(isAside) ? 2 : next.length;
  for (let from = 1; from < Math.min(most, next.length); from++) {
    const joined = [...part, ...next.slice(from)];
    if (match(joined)) {
      return joined;
    }
  }
  return part;
};

const splitAt = (found: string[], join: string): string[][] => {
  const parts: string[][] = [[]];
  for (const word of found) {
    if (word === join) {
      parts.push([]);
    } else {
      parts[parts.length - 1].push(word);
    }
  }
  return parts;
};

/** The first choice of "butter or oil". */
const matchFirst = (found: string[]): Match | undefined => {
  const options = splitAt(found, "or");
  for (const [at, option] of options.entries()) {
    const next = options[at + 1];
    const joined = withSharedEnding(option, next);
    const isHanging =
      joined === option &&
      option.every((word) => isAside(word) || COLOURS.has(word));
    if (isHanging && next) {
      continue;
    }
    return match(joined);
  }
  return undefined;
};

/** One of "salt and pepper". Unsure about "garlic and sea salt". */
const matchPart = (
  part: string[],
  next: string[] | undefined,
): Match | undefined => {
  const alone = matchFirst(part);
  const joined = withSharedEnding(part, next);
  if (joined === part) {
    return alone;
  }
  const together = match(joined);
  return !alone || alone.entry.name === together?.entry.name
    ? together
    : undefined;
};

/** "2 peppers, diced" aren't the spice. */
const WHOLE_PEPPERS =
  /^([^a-z]*[\d½¼¾⅓⅔⅛][^a-z]*(?:(?:small|medium|large) )?)peppers?(?= *(?:[,(]|$))/;

/** "1 pepper, stem and seeds removed". */
const REMOVED =
  /(?:\b(?:stem|seed|rib|core|pit|skin|bone|tail|root|end|top|membrane)s?(?: and |, | & )?)+ (?:removed|trimmed|discarded)\b/g;

/** "3 cloves" is still a count: it doesn't say cloves of what. */
const SIZES = /^(?:small|medium|large|cloves?|dozen)$/;

/** Skips "1 cup plus 2 tablespoons" as well as "1 cup". */
const afterAmount = (text: string): string => {
  const rest = text.slice(readQuantity(text)?.end ?? 0);
  const more = /^[^,(]{0,20}?(?:\bplus|\+) (?=[\d½¼¾⅓⅔⅛])/.exec(rest);
  return more ? afterAmount(rest.slice(more[0].length)) : rest;
};

/**
 * The food with exactly this name. "Apricots" in a recipe may be dried ones,
 * but on a shopping list they are what they say.
 */
export const foodNamed = (name: string): Food | undefined =>
  getIndex().names.get(wordsOf(plainText(name)).join(" "));

/**
 * The foods an ingredient line asks for: usually one, two for "salt and
 * pepper", none when unsure. It names what you would buy, so "juice of 1
 * lemon" is a lemon and "2 egg yolks" are eggs.
 */
export const foodsIn = (line: string): Food[] => {
  const text = plainText(line)
    .replace(/^\s*optional\b[^:]{0,30}:/, "")
    .replace(/\bhalf[- ](?:and|&|n)[- ]half\b/g, "half-half")
    .replace(/\b(?:bone|skin|shell|head|tail)s?[- ](?:in|on|off)\b/g, "")
    .replace(/\bin adobo\b/g, "adobo")
    .replace(/\bnon[- ]fat\b/g, "nonfat")
    .replace(/\bice[- ]cold\b/g, "cold")
    .replace(
      /\bfresh or (?:frozen|canned|dried|dry|pickled|bottled)\b/g,
      "fresh",
    )
    .replace(REMOVED, "")
    .replace(WHOLE_PEPPERS, "$1bell pepper");
  const quantity = readQuantity(text);
  const unit = quantity?.unit;
  const asides = (text.match(/\([^()]*\)/g) ?? []).filter(
    (aside) => !/\b(?:or|fresh|dried)\b/.test(aside),
  );
  const rest = afterAmount(text)
    .replace(/\([^()]*\)/g, " ")
    .replace(/\band ?\/ ?or\b/g, "and")
    .replace(/[&+]/g, " and ")
    .replace(/([a-z]) ?\/ ?(?=[a-z])/g, "$1 or ")
    .replace(
      /^\W*(?:the )?(?:juice|zest|rind|peel)(?: and (?:juice|zest))? (?:of|from) /,
      "",
    );

  const isNamed = (piece: string[]): boolean =>
    piece.some((word) => !isAside(word) && !STATES.has(word)) ||
    match(piece) !== undefined;

  // "boneless, skinless chicken breast": skip pieces that only describe.
  const pieces = rest.split(/[,;:([]|\s[-–—]\s/).map(wordsOf);
  const named = pieces.find(isNamed);
  if (!named) {
    return [];
  }
  const tail = named.findIndex((word) => TAIL.has(word));
  const context = {
    all: wordsOf([rest, ...asides].join(" ")),
    unit,
    counted:
      quantity !== null &&
      (!unit || SIZES.test(unit) || wordsOf(unit).some((w) => !isAside(w))),
  };

  // "sea salt, black pepper & garlic powder", with no amount, is a list.
  const isList = !quantity && !/\bor\b/.test(rest);
  const listed = isList
    ? pieces
        .slice(pieces.indexOf(named) + 1)
        .filter((piece) => match(piece) ?? piece.includes("and"))
    : [];
  const parts = [tail > 0 ? named.slice(0, tail) : named, ...listed]
    .flatMap((piece) => splitAt(piece, "and"))
    .filter(isNamed);
  const foods: Food[] = [];
  for (const [at, part] of parts.entries()) {
    const found = matchPart(part, parts[at + 1]);
    const food = found && settle(found, context);
    if (!food) {
      // Half of "gobo and carrots" would pass for the whole line.
      return [];
    }
    if (!foods.some(({ name }) => name === food.name)) {
      foods.push(food);
    }
  }
  return foods;
};
