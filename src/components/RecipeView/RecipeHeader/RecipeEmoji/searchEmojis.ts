import { type EmojiOption, FOOD_EMOJIS } from "./foodEmojis";

import { isSameEmoji, MAX_EMOJI_LENGTH } from "../../../../utils/recipeEmoji";

// One emoji, including those joined from several such as 🧑‍🍳.
const SINGLE_EMOJI =
  /^\p{RI}{2}$|^[#*\d]\ufe0f?\u20e3$|^\p{Extended_Pictographic}[\u{e0020}-\u{e007f}]+$|^\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?(\u200d\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?)*$/u;

const wordsOf = (text: string): string[] =>
  text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** "tacos" and "taco", "cherries" and "cherry", "potatoes" and "potato". */
const singular = (word: string): string =>
  word
    .replace(/ies$/, "y")
    .replace(/(o|ch|sh)es$/, "$1")
    .replace(/([^s])s$/, "$1");

/**
 * Those of `emojis` with a word starting with each word typed, name matches
 * first. An emoji typed or pasted in is offered as it is, so any can be used.
 */
export const searchEmojis = (
  query: string,
  emojis: EmojiOption[] = FOOD_EMOJIS,
): EmojiOption[] => {
  const typed = query.trim();
  if (SINGLE_EMOJI.test(typed) && typed.length <= MAX_EMOJI_LENGTH) {
    const known = emojis.find(({ emoji }) => isSameEmoji(emoji, typed));
    return [known ?? { emoji: typed, name: "Your emoji", words: "" }];
  }
  const terms = wordsOf(typed).map((word) => [
    ` ${word}`,
    ` ${singular(word)}`,
  ]);
  if (terms.length === 0) {
    return [];
  }
  const inName: EmojiOption[] = [];
  const others: EmojiOption[] = [];
  for (const option of emojis) {
    if (terms.every((forms) => forms.some((it) => option.words.includes(it)))) {
      const name = ` ${option.name.toLowerCase()}`;
      const isNamed = terms[0].some((it) => name.includes(it));
      (isNamed ? inName : others).push(option);
    }
  }
  return [...inName, ...others];
};

/** The emojis sharing the most words with a recipe's title, best first. */
export const suggestEmojis = (title: string, limit: number): EmojiOption[] => {
  const terms = new Set(wordsOf(title).map(singular));
  return FOOD_EMOJIS.map((item) => {
    const nameWords = wordsOf(item.name).map(singular);
    const words = new Set(wordsOf(item.words).map(singular));
    const shared = [...words].filter((word) => terms.has(word));
    // A match on the name itself outranks one on a related word.
    const named = shared.filter((word) => nameWords.includes(word));
    return { item, score: shared.length + named.length };
  })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ item }) => item);
};
