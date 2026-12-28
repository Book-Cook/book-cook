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
    !COUNTS.test(line) &&
    !PART.test(line) &&
    !NOT_A_NAME.test(line) &&
    !isRating(line) &&
    !TALKS.test(line.replace(/’/g, "'"))
  );
};

/**
 * The line above the ingredients that names the dish, or undefined unless
 * there is no doubt. A site's name or a category can sit next to the real
 * name, so between two the one the rest of the recipe talks about wins.
 */
export const findName = (
  before: string[],
  recipe: string[],
): string | undefined => {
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
