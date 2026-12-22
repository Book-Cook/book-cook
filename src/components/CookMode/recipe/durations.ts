import { tokenize, type Token } from "./tokens";

/** A time written in a step, such as "8–10 minutes" or "1 hr 30 min". */
export type Duration = {
  start: number;
  end: number;
  /** The shortest time the step allows; a timer for a range checks early. */
  seconds: number;
  /** The upper end of a range, when there is one. */
  maxSeconds?: number;
};

const UNIT_SECONDS: Record<string, number> = {
  sec: 1,
  secs: 1,
  second: 1,
  seconds: 1,
  min: 60,
  mins: 60,
  minute: 60,
  minutes: 60,
  h: 3600,
  hr: 3600,
  hrs: 3600,
  hour: 3600,
  hours: 3600,
};

export const isTimeUnit = (word: string | undefined): boolean =>
  word !== undefined && word in UNIT_SECONDS;

const NUMBER_WORDS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
  sixty: 60,
};

const RANGE_WORDS = new Set(["to", "or"]);

type Amount = { value: number; next: number };

const amountAt = (tokens: Token[], i: number): Amount | null => {
  const token = tokens[i];
  if (token?.type === "number") {
    return { value: token.value, next: i + 1 };
  }
  if (token?.type !== "word") {
    return null;
  }
  const after = tokens[i + 1];
  if (
    token.text === "half" &&
    after?.type === "word" &&
    (after.text === "an" || after.text === "a")
  ) {
    return { value: 0.5, next: i + 2 };
  }
  return token.text in NUMBER_WORDS
    ? { value: NUMBER_WORDS[token.text], next: i + 1 }
    : null;
};

type Term = { min: number; max: number; unit: number; next: number };

/** "8", "8-10" or "8 to 10", then a unit: "8–10 minutes", "a 10-minute rest". */
const termAt = (
  tokens: Token[],
  i: number,
  afterHours = false,
): Term | null => {
  const low = amountAt(tokens, i);
  if (!low) {
    return null;
  }
  let high = low;
  const between = tokens[low.next];
  if (
    between?.type === "dash" ||
    (between?.type === "word" && RANGE_WORDS.has(between.text))
  ) {
    high = amountAt(tokens, low.next + 1) ?? low;
  }
  let j = high.next;
  if (tokens[j]?.type === "dash") {
    j += 1;
  }
  const unitToken = tokens[j];
  const name = unitToken?.type === "word" ? unitToken.text : "";
  // "m" is only minutes in "1h 30m"; elsewhere it may be metres.
  const unit = afterHours && name === "m" ? 60 : UNIT_SECONDS[name];
  if (!unit) {
    return null;
  }
  return {
    min: low.value * unit,
    max: Math.max(high.value, low.value) * unit,
    unit,
    next: j + 1,
  };
};

/** Only spaces, a comma or "and" may join "1 hour" to "30 minutes". */
const JOINER = /^\s*(?:,|and)?\s*$/i;

export const findDurations = (text: string): Duration[] => {
  const tokens = tokenize(text);
  const found: Duration[] = [];
  let i = 0;
  while (i < tokens.length) {
    let term = termAt(tokens, i);
    if (!term) {
      i += 1;
      continue;
    }
    let { min, max } = term;
    let next = term.next;
    for (;;) {
      const joined = tokens[next];
      const from =
        joined?.type === "word" && joined.text === "and" ? next + 1 : next;
      const following = termAt(tokens, from, term.unit === 3600);
      if (
        !following ||
        following.unit >= term.unit ||
        !JOINER.test(text.slice(tokens[next - 1].end, tokens[from].start))
      ) {
        break;
      }
      min += following.min;
      max += following.max;
      term = following;
      next = following.next;
    }
    if (min > 0) {
      found.push({
        start: tokens[i].start,
        end: tokens[next - 1].end,
        seconds: Math.round(min),
        maxSeconds: max > min ? Math.round(max) : undefined,
      });
    }
    i = next;
  }
  return found;
};
