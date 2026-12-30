import { singular } from "./words";

const SKIPPED = new Set(
  "a an and at by for from in of on or the to with my our your best easy recipe".split(
    " ",
  ),
);
const MAX_WORDS = 60;
const MAX_WORD_LENGTH = 30;

const plainWords = (text: string): string[] =>
  (
    text
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  ).filter((word) => !SKIPPED.has(word) && word.length <= MAX_WORD_LENGTH);

/** What finds a recipe: its words, each as written and as singular. */
export const searchWords = (texts: string[]): string[] =>
  [
    ...new Set(
      texts.flatMap(plainWords).flatMap((word) => [word, singular(word)]),
    ),
  ].slice(0, MAX_WORDS);

/** For each word typed, the beginnings of the stored words it means. */
export const searchedWords = (text: string): string[][] =>
  plainWords(text).map((word) => [
    ...new Set([
      word,
      singular(word),
      ...(word.length > 3 ? [word.replace(/s$/, "")] : []),
    ]),
  ]);
