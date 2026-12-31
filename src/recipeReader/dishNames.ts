import { COMMUNITY_TAGS, isTagName } from "src/utils/communityTags";
import { singular } from "./words";

export type DishName = {
  /** As cooks write it: "banana bread", "pancakes". */
  name: string;
  /** The same for "pancake" and "pancakes". */
  key: string;
  /** What came before a name of one word: "beef" of "beef stroganoff". */
  before?: string;
};

/** What is left of these is not part of the name. */
const ASIDE =
  /[([{:;,|/–—!?.]|\s-\s|\b(?:with|without|in|on|over|for|from|by|topped|served|using|made|aka|or|recipes?|ii+|v\d+)\b/;
/** Said of any dish, so no part of its name. */
const PRAISE = new Set(
  "a an and at my our your the this that best better easy easiest simple quick fast perfect ultimate classic traditional authentic homemade home style favorite favourite famous healthy healthier creamy crispy crunchy fluffy soft chewy moist juicy tender rich fresh light hearty cozy cosy comforting delicious tasty yummy amazing awesome good great super simply really very basic original old new top little mini big giant copycat spicy sweet savory savoury warm cold hot leftover leftovers weeknight weekend holiday family minute ingredient ingredients pot pan baked fried roasted grilled vegan vegetarian free version way trending picks following untitled test copy ever style sunday smoky lighter garlicky".split(
    " ",
  ),
);
const KNOWN = new Set(COMMUNITY_TAGS.flatMap((tag) => [tag, singular(tag)]));
const PAIR = /^([\p{L}'-]+) (?:and|&|n) ([\p{L}'-]+)$/u;
const MAX_LENGTH = 30;

const isWord = (word: string): boolean =>
  /^\p{L}[\p{L}'-]+\p{L}$/u.test(word) &&
  !PRAISE.has(word) &&
  !/'s$/.test(word);

const named = (words: string[], before?: string): DishName[] => {
  const name = words.join(" ");
  const key = [...words.slice(0, -1), singular(words[words.length - 1])].join(
    " ",
  );
  return name.length <= MAX_LENGTH && !KNOWN.has(name) && !KNOWN.has(key)
    ? [{ name, key, ...(before && { before }) }]
    : [];
};

/** Tags a cook wrote, as names. Praise is no use for finding anything. */
export const writtenNames = (tags: string[]): DishName[] =>
  tags
    .map((tag) =>
      tag.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim(),
    )
    .filter((tag) => isTagName(tag) && !PRAISE.has(tag))
    .flatMap((tag) => named(tag.split(/\s+/)));

/**
 * What a title calls its dish, the general name first: "Easy Beef Stroganoff
 * with Mushrooms" is "stroganoff" and "beef stroganoff". A title may be about
 * anything, so a name means little until several cooks use it.
 */
export const dishNames = (title: string): DishName[] => {
  const words = title
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[‘’]/g, "'")
    .toLowerCase()
    .trim()
    .split(ASIDE)[0]
    .trim();
  const pair = PAIR.exec(words);
  if (pair && isWord(pair[1]) && isWord(pair[2])) {
    return named([pair[1], "and", pair[2]]);
  }
  const all = words
    .split(/ (?:and|&) /)[0]
    .split(/\s+/)
    .filter(Boolean);
  const last = all.at(-1);
  if (!last || !isWord(last)) {
    return [];
  }
  const before = all.at(-2);
  // "One-pan" and "slow-cooked" say how, not what.
  return before && isWord(before) && !before.includes("-")
    ? [...named([last], before), ...named([before, last])]
    : named([last]);
};
