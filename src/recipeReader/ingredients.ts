import { readQuantity } from "./quantity";
import { words, type Word } from "./words";

/**
 * Words that describe an ingredient rather than name it. Leaving them out is
 * what lets "1 large onion, finely chopped" be found in "add the onion".
 */
export const NOT_NAMES = new Set(
  [
    "a an the of some few",
    "large small medium big extra fresh freshly dried dry ground whole",
    "chopped finely roughly coarsely thinly thickly minced diced sliced grated",
    "shredded crushed peeled cubed halved quartered trimmed rinsed drained",
    "softened melted beaten room temperature cold warm boiling",
    "boneless skinless raw cooked canned frozen ripe virgin plain unsalted",
    "organic heaping heaped level packed lightly about approximately",
    "cup tablespoon tbsp tbs teaspoon tsp gram g kg ml l litre liter oz ounce",
    "lb pound pinch dash handful bunch can tin jar package packet stick",
    "clove sprig stalk slice piece head knob",
  ]
    .join(" ")
    .split(" ")
    .map((word) => words(word)[0].word),
);

/** Everything after these is how to use it, not what it is: "salt to taste". */
const ENDS_NAME = new Set(["for", "to", "plus", "optional", "divided"]);
const ALTERNATIVES = new Set(["and", "or"]);

/**
 * Part of a name ("brown sugar", "hot sauce") that steps also use to describe
 * food ("until golden brown"), so on its own it identifies nothing.
 */
const DESCRIBES_FOOD = new Set(
  [
    "brown golden red green white black yellow orange purple pink dark light",
    "hot sweet sour bitter soft hard thick thin crispy crisp smooth fine heavy",
    "baking cooking sauce mixture",
  ]
    .join(" ")
    .split(" "),
);

/** The name an ingredient line describes, as one or more word sequences. */
const namesOf = (line: string): string[][] => {
  const afterAmount = line.slice(readQuantity(line)?.end ?? 0);
  // Brackets hold asides ("10g (2 tsp) salt"); a comma or semicolon starts
  // preparation notes ("fillets, thinly sliced").
  const name = afterAmount.replace(/\([^()]*\)/g, " ").split(/[,;]/)[0];
  const names: string[][] = [[]];
  for (const { word } of words(name)) {
    if (ENDS_NAME.has(word)) {
      break;
    }
    if (ALTERNATIVES.has(word)) {
      names.push([]);
    } else if (!NOT_NAMES.has(word)) {
      names[names.length - 1].push(word);
    }
  }
  return names.filter((parts) => parts.length > 0);
};

/** "2g chili powder, or 1g paprika + 1g cumin": the rest is instead of it. */
const INSTEAD = /\bor\s+[~\d½⅓⅔¼¾⅛]/i;

/** "4kg water + 48g salt" is two ingredients; "1 cup + 2 tbsp flour" is one. */
export const splitCombined = (line: string): string[] => {
  for (const join of line.matchAll(/\s+(?:\+|plus)\s+/gi)) {
    const before = line.slice(0, join.index);
    const after = line.slice(join.index + join[0].length);
    const inBrackets = before.split("(").length > before.split(")").length;
    if (
      !inBrackets &&
      !INSTEAD.test(before) &&
      readQuantity(before) &&
      readQuantity(after) &&
      namesOf(before).length > 0 &&
      namesOf(after).length > 0
    ) {
      return [before, ...splitCombined(after)];
    }
  }
  return [line];
};

export type Mention = { start: number; end: number; ingredient: number };

type Candidate = { ingredient: number; parts: string[] };

const sequenceAt = (found: Word[], at: number, parts: string[]) =>
  parts.every((part, offset) => found[at + offset]?.word === part);

/**
 * Finds the ingredients a step mentions. Ambiguity is left unlinked rather
 * than guessed: with olive oil and sesame oil on the list, "heat the oil"
 * links neither, because showing the wrong amount is worse than none.
 */
export const createIngredientMatcher = (ingredients: string[]) => {
  const names = ingredients.map(namesOf);
  const phrases: Candidate[] = names
    .flatMap((list, ingredient) => list.map((parts) => ({ ingredient, parts })))
    .sort((a, b) => b.parts.length - a.parts.length);

  // The last word of a name is what a step usually calls it: "the beef".
  const byHead = new Map<string, Set<number>>();
  // Any other naming word, used only when it points at one ingredient and is
  // nobody's head: "parmesan" for "parmesan cheese", but not "beef" for
  // "beef stock" while "ground beef" is also on the list.
  const byWord = new Map<string, Set<number>>();
  const add = (map: Map<string, Set<number>>, key: string, value: number) =>
    map.set(key, (map.get(key) ?? new Set()).add(value));
  for (const { ingredient, parts } of phrases) {
    add(byHead, parts[parts.length - 1], ingredient);
    for (const part of parts.slice(0, -1)) {
      if (!DESCRIBES_FOOD.has(part)) {
        add(byWord, part, ingredient);
      }
    }
  }
  const only = (set: Set<number> | undefined) =>
    set?.size === 1 ? [...set][0] : undefined;

  return (step: string): Mention[] => {
    const found = words(step);
    const taken = new Array<boolean>(found.length).fill(false);
    const mentions: Mention[] = [];
    const take = (at: number, length: number, ingredient: number) => {
      taken.fill(true, at, at + length);
      mentions.push({
        start: found[at].start,
        end: found[at + length - 1].end,
        ingredient,
      });
    };

    for (const { ingredient, parts } of phrases) {
      if (parts.length < 2) {
        break;
      }
      for (let at = 0; at + parts.length <= found.length; at++) {
        if (
          !taken.slice(at, at + parts.length).some(Boolean) &&
          sequenceAt(found, at, parts)
        ) {
          take(at, parts.length, ingredient);
        }
      }
    }

    found.forEach(({ word }, at) => {
      if (taken[at]) {
        return;
      }
      const heads = byHead.get(word);
      const ingredient = heads ? only(heads) : only(byWord.get(word));
      if (ingredient !== undefined) {
        take(at, 1, ingredient);
      }
    });

    return mentions.sort((a, b) => a.start - b.start);
  };
};
