import { EMOJI_GROUPS, type FoodEmoji } from "./foodEmojis";

const ALL_EMOJIS = EMOJI_GROUPS.flatMap(({ emojis }) => emojis);

// One emoji, including those joined from several such as 🧑‍🍳.
const SINGLE_EMOJI =
  /^\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?(\u200d\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?)*$/u;

/** The longest emoji the recipe API accepts. */
const MAX_EMOJI_LENGTH = 10;

const wordsOf = (text: string): string[] =>
  text.toLowerCase().match(/\p{L}+/gu) ?? [];

/** "tacos" and "taco", "cherries" and "cherry", "potatoes" and "potato". */
const singular = (word: string): string =>
  word
    .replace(/ies$/, "y")
    .replace(/(o|ch|sh)es$/, "$1")
    .replace(/([^s])s$/, "$1");

/**
 * Emojis with a word starting with each word typed, name matches first. An
 * emoji typed or pasted in is offered as it is, so any can be used.
 */
export const searchEmojis = (query: string): FoodEmoji[] => {
  const typed = query.trim();
  if (SINGLE_EMOJI.test(typed) && typed.length <= MAX_EMOJI_LENGTH) {
    const known = ALL_EMOJIS.find(({ emoji }) => emoji === typed);
    return [known ?? { emoji: typed, name: "Your emoji", words: [] }];
  }
  const terms = wordsOf(typed).map(singular);
  if (terms.length === 0) {
    return [];
  }
  const matches = ALL_EMOJIS.filter(({ words }) =>
    terms.every((term) => words.some((word) => word.startsWith(term))),
  );
  const inName = ({ name }: FoodEmoji): boolean =>
    wordsOf(name).some((word) => word.startsWith(terms[0]));
  return [
    ...matches.filter(inName),
    ...matches.filter((match) => !inName(match)),
  ];
};

/** The emojis sharing the most words with a recipe's title, best first. */
export const suggestEmojis = (title: string, limit: number): FoodEmoji[] => {
  const terms = new Set(wordsOf(title).map(singular));
  return ALL_EMOJIS.map((item) => {
    const nameWords = wordsOf(item.name).map(singular);
    const words = new Set(item.words.map(singular));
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
