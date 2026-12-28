import { isFact, wordsIn } from "./lines";

/** Lines around a recipe's name on a website that never are the name. */
const NOT_A_NAME =
  /^(?:author|by|byby|course|cuisine|category|keywords?|method|description|dietary|diet|cost|print|save|pin|rate|jump|get|hungry|step|email|add|see|want|no reviews|watch|updated|published|posted|home|recipes?|mains?|serves?|yields?|makes|prep|cook|bake|total|time|notes?|intro(?:duction)?|about|photos?|advertisement|subscribe|share)(?![\p{L}])|https?:|www\.|@/iu;

/** "4.86 stars (227 ratings)" */
const isRating = (line: string): boolean =>
  /\d/.test(line) && /\bstars?\b/i.test(line);

/** Someone talking about the recipe rather than naming it. */
const TALKS =
  /\b(?:i|i'm|i've|it|it's|is|are|was|we|you|your|this|these|here|here's|thanks|thank|love|loved|hi|hey|hello|dear|please)\b/i;

/** "8 servings", "25–26 cookies", "Cooling Time: 10 minutes". */
const COUNTS =
  /^\d[\d\s–-]*\p{L}+(?:\s+\p{L}+)?$|:\s*\d|\d\s*(?:minutes?|hours?)\s+(?:mins?|hrs?)\b/iu;

/** "7 Layer Dip", which only looks like a count. */
const COUNTED_DISH =
  /^\d+[\s-]+(?:ingredients?|layer|bean|egg|cheese|minute|hour|step|pot|pan|day|spice|grain)\s+(?!yolks?$|whites?$)\p{L}/iu;

/** Part of a dish or a kind of food: a heading or a category, not a name. */
const PART =
  /^(?:the |for the )?(?:sauces?|dressings?|salads?|fillings?|toppings?|doughs?|batters?|crusts?|frostings?|icings?|glazes?|marinades?|garnish(?:es)?|cakes?|cookies|muffins|cupcakes|breads?|pies?|soups?|sandwich(?:es)?|chicken|beef|pork|lamb|fish|seafood|turkey|pasta|rice|vegetables?|vegetarian|vegan|desserts?|appetizers?|snacks?|sides?|drinks?|breakfast|brunch|lunch|dinner)$/i;

/** Words too common in recipes and site names to tell a dish by. */
const COMMON_WORDS = new Set(
  "the and with for from best easy simple classic recipe recipes how cook cooks cooking make makes homemade dish dishes food foods kitchen blog breakfast lunch dinner dessert desserts salt pepper butter sugar flour oil water garlic".split(
    " ",
  ),
);

const keyWords = (text: string): string[] => [
  ...new Set(
    wordsIn(text.toLowerCase())
      .filter((word) => word.length > 2 && !COMMON_WORDS.has(word))
      .map((word) => word.replace(/(?:es|s)$/, "")),
  ),
];

const couldBeName = (line: string): boolean => {
  const words = wordsIn(line);
  return (
    words.length > 0 &&
    words.length <= 14 &&
    line.length <= 100 &&
    !/[:,]$/.test(line) &&
    !(/\.$/.test(line) && words.length > 6) &&
    !isFact(line) &&
    (!COUNTS.test(line) || COUNTED_DISH.test(line)) &&
    !PART.test(line) &&
    !NOT_A_NAME.test(line) &&
    !isRating(line) &&
    !TALKS.test(line.replace(/’/g, "'"))
  );
};

/**
 * The line above the ingredients that names the dish, or undefined unless
 * there is no doubt. A site's name or a category can sit next to the real
 * name, so between two the one the rest of the recipe talks about wins. A line
 * alone above an "Ingredients" label (`isLabelled`) has nothing to be
 * confused with.
 */
export const findName = (
  before: string[],
  recipe: string[],
  isLabelled = false,
): string | undefined => {
  const [only, ...others] = before.filter((line) => !isFact(line));
  if (isLabelled && only && others.length === 0 && couldBeName(only)) {
    return only;
  }
  const candidates = before.slice(0, 4).filter(couldBeName).slice(0, 3);
  const scored = candidates.map((line) => {
    const rest = new Set(
      keyWords([...before.filter((one) => one !== line), ...recipe].join(" ")),
    );
    return { line, score: keyWords(line).filter((w) => rest.has(w)).length };
  });
  const [first, second] = [...scored].sort((a, b) => b.score - a.score);
  const isClear = second
    ? first.score > Math.max(second.score, 1)
    : first?.score > 0;
  return isClear ? first.line : undefined;
};

/** Headings that say what the page is, not what the dish is. */
const PAGE_HEADING =
  /^(?:(?:the |full |my |your )?recipes?(?: card| details| info)?|overview|introduction|about(?: this recipe)?|description|summary|details|at a glance)$/i;

const PICTOGRAPHS =
  /(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F|\u200D)+/gu;

/** A line of markdown as it reads on the page. */
export const withoutMarkup = (line: string): string =>
  line
    .replace(/^\s*(?:>\s*)?(?:#{1,6}\s+)?/, "")
    .replace(/\s+#+\s*$/, "")
    .replace(/!?\[([^\][]*)\]\([^()\s]*\)/g, "$1")
    .replace(/\*+|__+|~~|`/g, "")
    .replace(/(^|\s)_(?=\S)|(\S)_(?=\s|$)/g, "$1$2")
    .replace(/\\([^\p{L}\p{N}\s])/gu, "$1")
    .trim();

/** The dish in "🍪 Recipe: Brown Butter Cookies". */
const nameIn = (line: string): string =>
  withoutMarkup(line)
    .replace(PICTOGRAPHS, " ")
    .replace(/^\s*(?:recipe(?: name| title)?|title|dish|name)\s*:\s*/i, "")
    .replace(/\s+/g, " ")
    .replace(/\s*:$/, "")
    .trim();

const BOLD = 7;
const LABELLED =
  /^\W*(?:recipe(?: name| title)?|title|dish|name)\W*:\W*\p{L}/iu;

/** How strongly a line is set as a heading, 1 the most; undefined if it isn't. */
const headingLevel = (line: string, below = ""): number | undefined => {
  const text = line.replace(PICTOGRAPHS, " ").replace(/^\s*>/, "").trim();
  const hashes = /^(#{1,6})\s/.exec(text);
  if (hashes) {
    return hashes[1].length;
  }
  if (/^\s*={3,}\s*$/.test(below)) {
    return 1;
  }
  const isBold =
    /^(?:\*\*|__)/.test(text) &&
    /(?:\*\*|__)$/.test(text) &&
    !/[^\s*_].*(?:\*\*|__).*[^\s*_]/.test(text);
  return isBold || LABELLED.test(text) ? BOLD : undefined;
};

const talks = (name: string): boolean => TALKS.test(name.replace(/’/g, "'"));

/**
 * The name in formatted text, given the lines above the ingredients: the
 * strongest heading, or failing that the line on top. `isLabelled` says an
 * "Ingredients" heading follows; without one, a heading over ingredients may
 * only name a part, like "Dough".
 */
export const findFormattedName = (
  opening: string[],
  recipe: string[],
  isLabelled: boolean,
): { at: number; name: string } | undefined => {
  const lines = opening
    .map((line, at) => ({
      at,
      name: nameIn(line),
      level: headingLevel(line, opening[at + 1]),
    }))
    .filter(({ name }) => /\p{L}/u.test(name));
  const isTop = (line: (typeof lines)[number]) => line === lines[0];
  const headings = lines.filter(
    (line) =>
      line.level !== undefined &&
      (isLabelled || line.level === 1) &&
      wordsIn(line.name).length <= 16 &&
      line.name.length <= 120 &&
      !isFact(line.name) &&
      !PAGE_HEADING.test(line.name),
  );
  const ranked = headings
    .filter(({ name }) => !talks(name))
    .sort((a, b) => (a.level ?? BOLD) - (b.level ?? BOLD));
  const strongest =
    ranked[0] ?? headings.find(({ level = BOLD }) => level < BOLD);
  const plain = lines.filter(
    (line) => line.level === undefined && couldBeName(line.name),
  );
  const isPlainOnTop =
    lines[0]?.level === undefined && !talks(lines[0]?.name ?? "");
  // A bold line under a plain one may be the name or a tagline.
  if (strongest && ((strongest.level ?? BOLD) < BOLD || !isPlainOnTop)) {
    return strongest;
  }
  if (plain.length === 0 || !isTop(plain[0])) {
    return undefined;
  }
  if (isLabelled && plain.length === 1 && !strongest) {
    return plain[0];
  }
  const choices = strongest ? [plain[0], strongest] : plain;
  const found = findName(
    choices.map(({ name }) => name),
    recipe,
  );
  return choices.find(({ name }) => name === found);
};
