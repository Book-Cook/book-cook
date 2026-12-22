import type { Mention } from "./ingredients";
import { measuresIn, readQuantity, type Span } from "./quantity";
import { tokenize, touching } from "./tokens";

/** An amount in a step; `fixed` ones are the same at every size. */
export type StepAmount = Span & { fixed: boolean };

/** "40g each", "¼ cup per pancake", "1 tbsp at a time", but not "on each side". */
const PER_PIECE =
  /\b(?:per|apiece|at a time|every)\b|\bbatches\s*\(|\beach\b(?!\s+(?:addition|time|batch|side|other|step|layer))/i;

/** "a 400g tin", "2 qt pot": the size of a thing, not how much goes in. */
const THING =
  /^\)?\s*(?:\/\s*[\d.]+\s*\p{L}+\s+)?(?:[\p{L}-]+\s+)?(?:cans?|tins?|jars?|packages?|packets?|bags?|blocks?|pots?|pans?|saucepans?|skillets?|dish(?:es)?|bowls?|jugs?|containers?|glass(?:es)?|mugs?|whippers?|siphons?|ramekins?|moulds?|molds?|measures?|measuring|scoops?|cookie|ladles?|loaf|balls?|pieces?|portions?|patties|patty|rounds?|mounds?|dollops?|chunks?)\b/iu;

/** "Divide the dough into 40g …" sets a size for each piece. */
const DIVIDES =
  /\b(?:divid|shap|roll|portion|form|cut|split|scoop)\p{L}*\b[^.;]*\b(?:into|in|of)\s+(?:(?:about|around|roughly|~)\s*)?(?:\d+\s*(?:[x×]\s*)?)?$/iu;

const SENTENCE_END = /[.!?;](?=\s|$)|\n/g;

const sentencesIn = (text: string): Span[] => {
  const spans: Span[] = [];
  let start = 0;
  for (const { index } of text.matchAll(SENTENCE_END)) {
    spans.push({ start, end: index });
    start = index + 1;
  }
  return [...spans, { start, end: text.length }];
};

/** What may stand between a count and what it counts: "2 large eggs". */
const COUNTED =
  /^\s+(?:(?:large|medium|small|whole|fresh|dried|ripe|cans?|tins?|packages?|packets?|sticks?|cloves?|heads?|sprigs?|stalks?|slices?|bunch(?:es)?)\s+)*(?:of\s+)?$/i;

/** A number before these is part of something else: "into 2", "step 2", "15×2". */
const NOT_A_COUNT = /(?:\binto|\bstep|[\d°/x×.,–—-])\s*$/i;

/**
 * Numbers standing right before an ingredient ("2 eggs", "1 can of
 * tomatoes") or before a size ("2 x 120g fillets").
 */
const countsIn = (
  text: string,
  mentions: Mention[],
  measures: Span[],
): Span[] => {
  const tokens = tokenize(text);
  return tokens.flatMap((token) => {
    if (
      token.type !== "number" ||
      NOT_A_COUNT.test(text.slice(0, token.start)) ||
      measures.some(
        ({ start, end }) => start <= token.start && token.end <= end,
      )
    ) {
      return [];
    }
    const { start } = token;
    const end = start + (readQuantity(text.slice(start))?.end ?? 0);
    const measure = measures.find((next) => next.start >= end);
    if (measure && /^\s*[x×]\s*$/i.test(text.slice(end, measure.start))) {
      return [{ start, end }];
    }
    const mention = mentions.find((next) => next.start >= end);
    // The noun comes too, so "1 egg" can become "2 eggs".
    const noun = tokens.find((next) => next.start >= end);
    return mention &&
      noun?.type === "word" &&
      noun.text !== "full" &&
      COUNTED.test(text.slice(end, mention.start)) &&
      touching(text, end, noun.start)
      ? [{ start, end: noun.end }]
      : [];
  });
};

/**
 * The amounts written inside a step. Anything that reads as a size or a share
 * for one piece is fixed; the reader is told it was left as written.
 */
export const findStepAmounts = (
  text: string,
  mentions: Mention[],
): StepAmount[] => {
  const sentences = sentencesIn(text);
  const measures = measuresIn(text);
  return [...measures, ...countsIn(text, mentions, measures)].map((span) => {
    const sentence = sentences.find(({ end }) => span.start < end);
    const isFixed =
      PER_PIECE.test(text.slice(sentence?.start, sentence?.end)) ||
      THING.test(text.slice(span.end)) ||
      /\d\s*[x×]\s*$/i.test(text.slice(0, span.start)) ||
      DIVIDES.test(text.slice(sentence?.start, span.start));
    return { ...span, fixed: isFixed };
  });
};
