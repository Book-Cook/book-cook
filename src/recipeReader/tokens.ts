/**
 * Splits recipe text into numbers, words and dashes, so amounts and times can
 * be read with a small grammar instead of one regular expression per format.
 */
export type Token =
  | {
      type: "number";
      value: number;
      /** Written as a fraction ("½", "1 1/2"), so scaled amounts stay fractions. */
      fraction: boolean;
      start: number;
      end: number;
    }
  | { type: "word"; text: string; start: number; end: number }
  | { type: "dash"; start: number; end: number };

const VULGAR: Record<string, number> = {
  "½": 1 / 2,
  "⅓": 1 / 3,
  "⅔": 2 / 3,
  "¼": 1 / 4,
  "¾": 3 / 4,
  "⅕": 1 / 5,
  "⅖": 2 / 5,
  "⅗": 3 / 5,
  "⅘": 4 / 5,
  "⅙": 1 / 6,
  "⅚": 5 / 6,
  "⅛": 1 / 8,
  "⅜": 3 / 8,
  "⅝": 5 / 8,
  "⅞": 7 / 8,
};

const TOKEN =
  /(\d{1,3}(?:,\d{3})+(?!\d)(?:\.\d+)?|(?:\d+(?:\.\d+)?|(?<!\d)\.\d+)(?:\s*[/⁄]\s*\d+)?)|([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])|([\p{L}']+)|([-–—])/gu;

const readNumber = (text: string) => {
  const [whole, over] = text
    .split(/[/⁄]/)
    .map((part) => Number(part.replace(/,/g, "").trim()));
  return over === undefined
    ? { value: whole, fraction: false }
    : { value: over > 0 ? whole / over : 0, fraction: true };
};

export const tokenize = (text: string): Token[] => {
  const tokens: Token[] = [];
  for (const match of text.matchAll(TOKEN)) {
    const start = match.index;
    const end = start + match[0].length;
    const last = tokens[tokens.length - 1];
    const isAnd = last?.type === "word" && last.text === "and";
    const previous = isAnd ? tokens[tokens.length - 2] : last;
    if (match[1] || match[2]) {
      const { value, fraction } = match[1]
        ? readNumber(match[1])
        : { value: VULGAR[match[2]], fraction: true };
      // "1 1/2", "1½" and "1 and 1/2" are one amount.
      if (
        fraction &&
        value < 1 &&
        previous?.type === "number" &&
        !previous.fraction &&
        /^\s*(?:and\s+)?$/i.test(text.slice(previous.end, start))
      ) {
        tokens.length -= isAnd ? 2 : 1;
        tokens.push({
          ...previous,
          value: previous.value + value,
          fraction: true,
          end,
        });
        continue;
      }
      tokens.push({ type: "number", value, fraction, start, end });
    } else if (match[3]) {
      tokens.push({ type: "word", text: match[3].toLowerCase(), start, end });
    } else {
      tokens.push({ type: "dash", start, end });
    }
  }
  return tokens;
};

/** Text between two tokens holds nothing but spaces. */
export const touching = (text: string, from: number, to: number) =>
  /^\s*$/.test(text.slice(from, to));
