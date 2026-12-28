import { startsWithAmount, startsWithVerb, wordsIn } from "./lines";

/** Belongs to the ingredient before it: "1 onion, finely diced". */
const PREPARATION =
  /^(?:(?:finely|roughly|thinly|freshly|coarsely|very|cut|at|to|for|plus|or|about|if|skin|bone|preferably|optional|room|divided|torn|cubed)\b|\p{L}+ed\b)/iu;

/** Ends a sentence, unlike the points in "1 lb. shrimp" and "1.5 cups". */
const SENTENCE_END = /[.!]\s+(?=\p{Lu})|(?<=\p{L}{4})[.!]\s+(?=\p{L})/u;

const TITLE = /^([^:,.\d]{2,40}):\s+(?=\S)/;

/**
 * "Shrimp pasta: 1 lb shrimp, 4 tbsp butter, salt. Boil the pasta." is how a
 * recipe looks in a text message. Returns its ingredients as lines and what
 * follows them, or null when the text is anything else.
 */
export const splitRun = (
  text: string,
): { title?: string; items: string[]; rest?: string } | null => {
  const title = TITLE.exec(text);
  if (title && startsWithVerb(title[1])) {
    return null;
  }
  const body = text.slice(title?.[0].length ?? 0);
  if (!startsWithAmount(body.split(",")[0])) {
    return null;
  }
  const end = SENTENCE_END.exec(body);
  const list = (end ? body.slice(0, end.index) : body).replace(/[.!]$/, "");
  const items: string[] = [];
  // Commas inside brackets are part of an aside.
  for (const piece of list.split(
    /(?:[,;]\s+|\s+and\s+(?=[\d½⅓⅔¼¾⅛]))(?![^()]{0,80}\))/i,
  )) {
    const item = piece.replace(/^(?:and|&)\s+/i, "").trim();
    if (items.length > 0 && PREPARATION.test(item)) {
      items[items.length - 1] += `, ${item}`;
    } else if (item) {
      items.push(item);
    }
  }
  const amounts = items.filter(startsWithAmount).length;
  if (
    amounts < 3 ||
    amounts * 2 < items.length ||
    items.some((item) => wordsIn(item).length > 9)
  ) {
    return null;
  }
  return {
    title: title?.[1].trim(),
    items,
    rest: end ? body.slice(end.index + end[0].length).trim() : undefined,
  };
};
