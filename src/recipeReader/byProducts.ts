/** "Pasta water", "cooking liquid", "pan juices": nothing else is called that. */
const MADE_BY_COOKING =
  /\b(?:(?:pasta|spaghetti|macaroni|noodles?|ramen|udon|soba|potato(?:es)?|starchy|cooking|soaking|poaching|blanching|boiling|braising|steaming)\b.*\b(?:water|liquid|juices?)|(?:pan|roasting|meat|cooking) juices?|drippings)\b/i;

const SET_ASIDE = /\b(?:reserved?|saved|remaining)\b/i;

const LEFT_OVER = /\bleft[- ]?overs?\b/i;

const LIQUID =
  /\b(?:water|liquid|juices?|marinade|brine|fat|grease|syrup|sauce|glaze|dressing|broth|stock)\b/i;

/**
 * Made along the way, so never bought or kept: "leftover hot noodle water",
 * "reserved marinade". Only for text naming no food that is sold.
 */
export const isByProduct = (text: string): boolean =>
  MADE_BY_COOKING.test(text) ||
  SET_ASIDE.test(text) ||
  (LEFT_OVER.test(text) && LIQUID.test(text));

/**
 * "Brown butter (from step 3)", "strawberries (from fruit prep)": its makings
 * are on the list already.
 */
export const isMadeEarlier = (text: string): boolean =>
  /\(from (?:the )?(?:step \d|[^()\d]{0,30}\b(?:prep|above|earlier)\b)[^()]*\)/i.test(
    text,
  );

/** "Leftover rice" is still rice to buy, for who has none left. */
export const withoutLeftover = (text: string): string =>
  text.replace(/\bleft[- ]?over\s+/i, "");
