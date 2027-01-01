import { isReadWhole, readBlocks, type Block } from "./blocks";
import { isFact, startsWithAmount } from "./lines";
import { readSections, sectionLabel } from "./readRecipeText";
import { findFormattedName, findName, withoutMarkup } from "./recipeName";

/** Formatting the writer chose; tidying would throw it away. */
const FORMATTED = /^\s*#{1,6}\s|^\||^\s*```|^={3,}\s*$|\[[^\][]+\]\(/m;

const isFormatted = (text: string): boolean =>
  FORMATTED.test(text) ||
  text
    .split("\n")
    .some(
      (line) =>
        /(?:^|\s)[*_]{2,3}[^\s*_]/.test(line) && /[^\s*_][*_]{2,3}/.test(line),
    );

const compact = (text: string) =>
  text.toLowerCase().replace(/[^\p{L}\p{N}½⅓⅔¼¾⅛]/gu, "");

/** Every line that was read is in the result; only section labels may go. */
const keepsEverything = (blocks: Block[], tidied: string): boolean => {
  const all = compact(tidied);
  return blocks.every(
    ({ text }) => sectionLabel(text) || all.includes(compact(text)),
  );
};

/** Cook mode must find the same ingredients and steps either way. */
const readsTheSame = (blocks: Block[], tidied: string): boolean => {
  const [a, b] = [blocks, readBlocks(tidied)].map((source) => {
    const { ingredients, steps } = readSections(source);
    return JSON.stringify([
      ingredients.map(({ block, group }) => [compact(block.text), group]),
      steps.map(({ text, details }) => [compact(text), details.map(compact)]),
    ]);
  });
  return a === b;
};

/** Recipe sites write units twice, the second for screen readers. */
const REPEATED_UNIT =
  /\b(minutes?|hours?|seconds?)\s+(?:mins?|minutes?|hrs?|hours?|secs?|seconds?)\b/gi;

/** Keeps "2020. A good year" or "- 5" from turning into a list of its own. */
const plain = (text: string) =>
  text.replace(/^(\s*)([#>*+-]|\d+\.)(?=\s)/, "$1\\$2");

export type TidyRecipe = {
  markdown: string;
  /** Set only when there is no doubt what the recipe is called. */
  named?: {
    name: string;
    /** The recipe without that line, for when the name is shown elsewhere. */
    markdown: string;
  };
};

/** Left in text by word processors and chat apps. */
const INVISIBLE = /[\u200B\u2060\uFEFF]/g;

const RULE = /^\s*(?:[-*_]\s*){3,}$/;
const UNDERLINE = /^\s*(?:={3,}|-{3,})\s*$/;
const LIST_ITEM = /^\s*(?:[-*+•]|\d+[.)])\s/;

/** AI chats hand markdown over inside one big code block. */
const withoutFence = (text: string): string =>
  /^\s*```(?:markdown|md|text)?[ \t]*\n([\s\S]*?)\n```\s*$/i.exec(text)?.[1] ??
  text;

/** Formatted text stays as written; only the line that names it moves out. */
const readFormatted = (pasted: string): TidyRecipe | null => {
  const text = withoutFence(pasted);
  const { ingredients, steps } = readSections(readBlocks(text));
  if (ingredients.length < 2 || steps.length === 0) {
    return null;
  }
  const lines = text.split("\n");
  const labels = lines.flatMap((line, at) => {
    const label = withoutMarkup(line).replace(/^[^\p{L}\p{N}]+/u, "");
    return !LIST_ITEM.test(line) && sectionLabel(label) ? [{ at, label }] : [];
  });
  const written = new Set(ingredients.map(({ block }) => compact(block.text)));
  const firstIngredient = lines.findIndex((line) =>
    written.has(compact(withoutMarkup(line.replace(LIST_ITEM, "")))),
  );
  const start = Math.min(
    labels[0]?.at ?? lines.length,
    firstIngredient < 0 ? lines.length : firstIngredient,
  );
  const found = findFormattedName(
    lines.slice(0, start),
    [
      ...ingredients.map(({ block }) => block.text),
      ...steps.map(({ text: step }) => step),
    ],
    labels[0]?.at === start &&
      labels.filter(({ label }) => /^ingredients?\W*$/i.test(label)).length < 2,
  );
  // A second "# Heading" that isn't "# Steps" could be a second recipe.
  const isOneRecipe = !lines.some(
    (line, at) =>
      at >= start && /^#\s/.test(line) && !labels.some((one) => one.at === at),
  );
  if (!found || !isOneRecipe) {
    return text === pasted ? null : { markdown: text };
  }
  const rest = lines.slice(found.at + 1);
  if (UNDERLINE.test(rest[0] ?? "")) {
    rest.shift();
  }
  const before = lines.slice(0, found.at);
  const isTop = before.every((line) => !line.trim() || RULE.test(line));
  while (isTop && rest.length > 0 && (!rest[0].trim() || RULE.test(rest[0]))) {
    rest.shift();
  }
  return {
    markdown: text,
    named: {
      name: found.name,
      markdown: [...(isTop ? [] : before), ...rest].join("\n").trim(),
    },
  };
};

/**
 * A pasted recipe as Book Cook writes one: ingredients in a list, steps
 * numbered, without what the website put around them. Returns null unless the
 * text is clearly a whole recipe and nothing in it would be lost, so the
 * paste can be left exactly as it was.
 */
export const tidyRecipeText = (text: string): TidyRecipe | null => {
  if (!isReadWhole(text)) {
    return null;
  }
  if (isFormatted(text)) {
    return readFormatted(text.replace(/\r\n?/g, "\n").replace(INVISIBLE, ""));
  }
  const blocks = readBlocks(
    text.replace(/\r\n?/g, "\n").replace(REPEATED_UNIT, "$1"),
  );
  const { ingredients, steps, notes, before } = readSections(blocks);
  const amounts = ingredients.filter(({ block }) =>
    startsWithAmount(block.text),
  ).length;
  if (amounts < 2 || amounts * 2 < ingredients.length || steps.length === 0) {
    return null;
  }

  const out = before.filter((line) => !isFact(line)).map(plain);
  // "Prep:5 minutes", "Serves:6" on one line under the introduction.
  const facts = before
    .filter(isFact)
    .map((line) => line.replace(/^([\p{L} ]+):\s*/u, "$1: "));
  if (facts.length > 0) {
    out.push(facts.join(" · "));
  }
  const list = <T extends { group?: string }>(
    items: T[],
    write: (item: T, index: number) => string,
  ) => {
    let group: string | undefined;
    let from = 0;
    let lines: string[] = [];
    const flush = () => {
      if (lines.length > 0) {
        out.push(lines.join("\n"));
      }
      lines = [];
    };
    items.forEach((item, at) => {
      if (item.group !== group) {
        flush();
        group = item.group;
        from = at;
        if (group) {
          out.push(`## ${group}`);
        }
      }
      lines.push(write(item, at - from));
    });
    flush();
  };

  out.push("# Ingredients");
  list(ingredients, ({ block }) => `- ${block.text}`);
  out.push("# Steps");
  list(steps, (step, index) =>
    [
      `${index + 1}. ${step.text}`,
      ...step.details.map((detail) => `    - ${detail}`),
    ].join("\n"),
  );
  for (const { heading, lines } of notes) {
    out.push(`# ${heading}`, ...lines.map(plain));
  }
  const tidied = out.join("\n\n");
  if (!keepsEverything(blocks, tidied) || !readsTheSame(blocks, tidied)) {
    return null;
  }
  const name = findName(
    before,
    [
      ...ingredients.map(({ block }) => block.text),
      ...steps.map(({ text: step }) => step),
    ],
    blocks.some(({ text: line }) => /^ingredients?\W*$/i.test(line)),
  );
  if (!name) {
    return { markdown: tidied };
  }
  const rest = [...out];
  rest.splice(rest.indexOf(plain(name)), 1);
  return { markdown: tidied, named: { name, markdown: rest.join("\n\n") } };
};
