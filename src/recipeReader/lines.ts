import type { Block } from "./blocks";
import { findDurations, isTimeUnit } from "./durations";
import { amountFirst, readQuantity } from "./quantity";

/** A line of the recipe that is not a heading. */
export type Line = {
  block: Exclude<Block, { type: "heading" }>;
  /** Position in the document. */
  at: number;
  group?: string;
};

/** What a step starts with. Left out: words that also start ingredients, like "cream". */
const VERBS = new Set(
  [
    "add adjust allow arrange assemble bake baste beat blanch blend blitz boil",
    "braise break bring broil brown brush check chill chop coat combine cook",
    "cool cover crush cut deglaze dice discard dissolve divide drain dredge",
    "drizzle drop dry emulsify fill finish flip fold form freeze fry garnish",
    "gather grate grease grill heat hold incorporate keep knead ladle layer leave let line lower",
    "make marinate mash measure melt microwave mince mix move parboil pat peel",
    "place poach pour prepare preheat press proof pull puree push put reduce",
    "refrigerate remove repeat reserve rest return rinse roast roll rub",
    "saute sauté scatter scoop scrape sear season separate serve set shape",
    "shred sift simmer skim slice soak spoon spread sprinkle squeeze stir",
    "strain stream stuff taste tear tip toast toss transfer trim turn use wait",
    "warm wash whip whisk wipe wrap",
  ]
    .join(" ")
    .split(" "),
);

export const startsWithVerb = (text: string): boolean =>
  VERBS.has(wordsIn(text)[0]?.toLowerCase() ?? "");

/** "Serves 4 · 1 hr" and the like describe the recipe; they are not steps. */
const FACTS =
  /^(?:(?:prep|cook|cooking|baking|total|active|resting)\s+time|total|serves|servings?|yields?|makes|calories|source|temp|temperature|time|steep(?=:)|[\p{L}]+\s+(?:setting|level|temperature))\b/iu;

/** "Prep: 10 minutes", "Protein: 4", "Servings8". Not "Sugar: 100g". */
const LABELLED_FACT =
  /^(?:(?:prep|cook|chill|rest|resting|marinating|rising|proofing|cooling|additional|freezing|inactive)\s*:\s*\d+\s*(?:h|m|d)|(?:cals?|kcal|protein|carbs?|carbohydrates|fat|fib(?:er|re)|servings?|serving size|yield)\s*:?\s*\d)/i;

export const isFact = (text: string): boolean =>
  /\d/.test(text) && (FACTS.test(text) || LABELLED_FACT.test(text));

export const wordsIn = (text: string): string[] =>
  text.match(/[\p{L}'’]+/gu) ?? [];

const STEP_TITLE = /^([^:.!?]{2,40}):\s+(\S.*)$/;

/** "Simmer: Start the potatoes cold" names the step before describing it. */
export const splitTitle = (text: string): { title?: string; text: string } => {
  const found = STEP_TITLE.exec(text);
  return found && wordsIn(found[1]).length > 0 && wordsIn(found[1]).length <= 5
    ? { title: found[1].trim(), text: found[2] }
    : { text };
};

const isSentence = (text: string, atLeast: number): boolean =>
  /[.!]$/.test(text) && wordsIn(text).length >= atLeast;

/** Says how much of something: "200g flour" or "Flour: 200g", not "10 minutes before serving". */
export const startsWithAmount = (line: string): boolean => {
  const text = amountFirst(line);
  const quantity = readQuantity(text);
  return (
    !isFact(line) &&
    !/^\d{1,2}[.)|]?\s*[.)|]\s/.test(line) &&
    quantity !== null &&
    !isTimeUnit(quantity.unit) &&
    /\p{L}/u.test(text.slice(quantity.end)) &&
    !isSentence(text, 6)
  );
};

const isStep = ({ block }: Line): boolean => {
  if (startsWithAmount(block.text) || isFact(block.text)) {
    return false;
  }
  if (block.type === "item" && block.ordered) {
    return true;
  }
  const { title, text } = splitTitle(block.text);
  const found = wordsIn(text);
  const [first = "", second = ""] = found.map((word) => word.toLowerCase());
  const verb = first.endsWith("ly") || first === "then" ? second : first;
  return (
    (VERBS.has(verb) && found.length >= 3) ||
    (findDurations(text).length > 0 && found.length >= 4) ||
    (title !== undefined && found.length >= 5) ||
    isSentence(text, 4) ||
    (block.type === "paragraph" && found.length >= 10)
  );
};

/** Splits lines that no heading explains by what each one says. */
export const sortLines = (
  lines: Line[],
): { ingredients: Line[]; steps: Line[] } => {
  const ingredients: Line[] = [];
  const steps: Line[] = [];
  let previous: Line[] = ingredients;
  const firstAmount = lines.findIndex(({ block }) =>
    startsWithAmount(block.text),
  );
  lines.forEach((line, index) => {
    const { block } = line;
    const inList = block.type === "item";
    if (startsWithAmount(block.text)) {
      ingredients.push(line);
      previous = ingredients;
    } else if (
      isStep(line) ||
      (inList && block.depth > 0 && steps.length > 0)
    ) {
      // Prose above the ingredients introduces the recipe.
      if (inList || index > firstAmount) {
        steps.push(line);
        previous = steps;
      }
    } else if (
      // "Salt: a pinch" among amounts, even in a recipe's second half.
      previous === ingredients &&
      !isFact(block.text) &&
      (inList || ingredients.length > 0)
    ) {
      ingredients.push(line);
    }
  });
  // A lone sentence with nothing around it is a remark, not a method.
  const isRemark =
    ingredients.length === 0 &&
    steps.length === 1 &&
    steps[0].block.type === "paragraph";
  return { ingredients, steps: isRemark ? [] : steps };
};
