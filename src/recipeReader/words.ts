/** A run of letters in a piece of text, with where it sits. */
export type Word = { word: string; start: number; end: number };

const WORD = /[\p{L}']+/gu;

const IRREGULAR: Record<string, string> = {
  leaves: "leaf",
  halves: "half",
  loaves: "loaf",
  knives: "knife",
};

/**
 * A singular form that both sides of a comparison reduce to the same way, so
 * "tomatoes" meets "tomato" and "berries" meets "berry". It does not need to
 * be correct English, only consistent.
 */
export const singular = (word: string): string => {
  const lower = word.toLowerCase().replace(/'s?$/, "");
  if (IRREGULAR[lower]) {
    return IRREGULAR[lower];
  }
  if (lower.length <= 3) {
    return lower;
  }
  if (lower.endsWith("ies")) {
    return `${lower.slice(0, -3)}y`;
  }
  if (/(?:ch|sh|ss|x|z|o)es$/.test(lower)) {
    return lower.slice(0, -2);
  }
  if (lower.endsWith("s") && !/(?:ss|us|is)$/.test(lower)) {
    return lower.slice(0, -1);
  }
  return lower;
};

export const words = (text: string): Word[] =>
  [...text.matchAll(WORD)].map((match) => ({
    word: singular(match[0]),
    start: match.index,
    end: match.index + match[0].length,
  }));
