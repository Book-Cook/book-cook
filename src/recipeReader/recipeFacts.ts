import { readBlocks } from "./blocks";
import { findDurations } from "./durations";
import { isFact, wordsIn } from "./lines";
import { readSections } from "./readRecipeText";

/** What a recipe says about itself, besides its ingredients and steps. */
export type RecipeFacts = {
  /** Its introduction, when it has one. */
  intro?: string;
  servings?: string;
  prepSeconds?: number;
  cookSeconds?: number;
  totalSeconds?: number;
};

const SERVINGS =
  /\b(?:serves|servings?|yields?)\b[^\d.]{0,12}(\d+(?:\s*[-–]\s*\d+)?)(?!\s*(?:g|ml|kcal|cal|cups?)\b)|\b(\d+(?:\s*[-–]\s*\d+)?)\s+servings\b/i;
const FEWEST_INTRO_WORDS = 6;
const LONGEST_FACT = 120;

/** The time written straight after a label: "Prep: 5 mins | Cook: 25 mins". */
const timeAfter = (label: RegExp, lines: string[]): number | undefined => {
  for (const line of lines) {
    const found = label.exec(line);
    if (found) {
      const rest = line.slice(found.index + found[0].length);
      const [time] = findDurations(rest);
      if (time && /^[\s:–-]*$/.test(rest.slice(0, time.start))) {
        return time.seconds;
      }
    }
  }
  return undefined;
};

export const recipeFacts = (markdown: string): RecipeFacts => {
  const blocks = readBlocks(markdown);
  const { before } = readSections(blocks);
  const lines = blocks
    .filter(
      ({ type, text }) =>
        text.length <= LONGEST_FACT &&
        (type === "heading" || isFact(text) || /\(serves\b/i.test(text)),
    )
    .map(({ text }) => text);
  const servings = lines.map((line) => SERVINGS.exec(line)).find(Boolean);
  return {
    intro: before.find(
      (line) => !isFact(line) && wordsIn(line).length >= FEWEST_INTRO_WORDS,
    ),
    servings: servings?.[1] ?? servings?.[2],
    prepSeconds: timeAfter(/\bprep(?:aration)?(?:\s+time)?\b/i, lines),
    cookSeconds: timeAfter(/\b(?:cook|cooking|baking)(?:\s+time)?\b/i, lines),
    totalSeconds: timeAfter(/\btotal(?:\s+time)?\b/i, lines),
  };
};
