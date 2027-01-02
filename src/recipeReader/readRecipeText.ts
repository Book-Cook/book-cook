import { readBlocks, type Block } from "./blocks";
import { findDurations, type Duration } from "./durations";
import {
  createIngredientMatcher,
  splitCombined,
  type Mention,
} from "./ingredients";
import {
  isFact,
  sortLines,
  splitTitle,
  startsWithAmount,
  startsWithVerb,
  wordsIn,
  type Line,
} from "./lines";
import { amountFirst, scaleLine } from "./quantity";
import { findStepAmounts, type StepAmount } from "./stepAmounts";
import { words } from "./words";

export type ParsedIngredient = { text: string; group?: string };

/** A piece of a step's text: plain, an ingredient it uses, an amount or a time. */
export type StepPart =
  | { kind: "text"; text: string }
  | { kind: "ingredient"; text: string; ingredient: number; counted?: boolean }
  | { kind: "amount"; text: string; fixed: boolean }
  | { kind: "time"; text: string; duration: Duration };

export type ParsedStep = {
  /** The name a step is written with, "Simmer: …". */
  title?: string;
  text: string;
  group?: string;
  /** Sub-points written under the step. */
  details: string[];
  detailParts: StepPart[][];
  parts: StepPart[];
  /** Indexes into the recipe's ingredients, in the order the step uses them. */
  ingredients: number[];
};

export type ParsedNote = { heading: string; lines: string[] };

export type ParsedRecipe = {
  ingredients: ParsedIngredient[];
  steps: ParsedStep[];
  notes: ParsedNote[];
};

type Kind = "ingredients" | "steps" | "aside" | "other";

const INGREDIENT_HEADINGS = new Set(["ingredient", "need", "shopping"]);
const STEP_HEADINGS = new Set([
  "step",
  "instruction",
  "direction",
  "method",
  "preparation",
  "procedure",
  "process",
  "technique",
  "how",
]);
/** About the recipe even when they name a part of it: "Ingredient notes". */
const REMARK_HEADINGS = new Set([
  "note",
  "variation",
  "substitution",
  "equipment",
  "hardware",
]);
/** "Tips" and "Chef's tip", but not "Spruce tip sorbet". */
const TIPS =
  /\btips\b(?!\s+(?!for\b|and\b|on\b|to\b)\p{L})|^(?:(?:pro|chef['’]?s?|cook['’]?s?)\s+)?tips?\b/iu;

/** Never a group of steps, even under a steps heading. */
const ASIDE_HEADINGS = new Set([
  "storage",
  "store",
  "storing",
  "reheat",
  "reheating",
  "ahead",
  "serving",
  "nutrition",
]);

const withoutAsides = (text: string) => text.replace(/\([^()]*\)/g, " ").trim();

/** "Instructions & notes" is instructions first. */
const kindOf = (heading: string): Kind =>
  withoutAsides(heading)
    .split(/&|\band\b/i)
    .map(kindOfSubject)
    .find((kind) => kind !== "other") ?? "other";

/** "Easy 3 Ingredient Pancakes" is a dish. */
const COUNTED_INGREDIENTS =
  /\b(?:\d+|two|three|four|five|six|seven)[\s-]+ingredients?\s+\p{L}/iu;

const kindOfSubject = (subject: string): Kind => {
  if (COUNTED_INGREDIENTS.test(subject)) {
    return "other";
  }
  const found = words(subject);
  const has = (set: Set<string>) => found.some(({ word }) => set.has(word));
  if (has(REMARK_HEADINGS) || TIPS.test(subject.trim())) {
    return "aside";
  }
  if (has(INGREDIENT_HEADINGS)) {
    // "b. Prepare dry ingredients" is something to do.
    return startsWithVerb(subject.replace(/^\s*[\da-z][.)]\s*/i, ""))
      ? "other"
      : "ingredients";
  }
  if (has(ASIDE_HEADINGS) || /\btime\s*$/i.test(subject)) {
    return "aside";
  }
  return has(STEP_HEADINGS) ? "steps" : "other";
};

const NUMBERED = /^\d+[.):]/;

/** "Step 2" or "Step 2: Bake". */
const NUMBERED_STEP = /^step\s*\d+\s*[:.)–—-]*\s*(.*)$/i;

/**
 * How many sub-points an item has. Bullets straight after a numbered item
 * count however they were indented.
 */
const pointsUnder = (blocks: Block[], at: number): number => {
  const item = blocks[at];
  if (item.type !== "item") {
    return 0;
  }
  let next = at + 1;
  for (; next < blocks.length; next++) {
    const point = blocks[next];
    if (
      point.type !== "item" ||
      !(point.depth > item.depth || (item.ordered && !point.ordered))
    ) {
      break;
    }
  }
  return next - at - 1;
};

/** "1. Make the dough" over several sub-points titles them. */
const isListTitle = (blocks: Block[], at: number): boolean => {
  const block = blocks[at];
  const { text } = block;
  const points = pointsUnder(blocks, at);
  const isBold = block.type === "item" && block.bold && block.ordered;
  return (
    points > 0 &&
    !startsWithAmount(text) &&
    !/[.!?]$/.test(text) &&
    (/:$/.test(text) || ((points > 1 || isBold) && wordsIn(text).length <= 6))
  );
};

/** What the parts of a dish are called. None is an ingredient by itself. */
const COMPONENTS = new Set(
  [
    "filling salad topping marinade ganache crust frosting",
    "icing glaze buttercream garnish vinaigrette crumble streusel batter base",
    "assembly brine meatball ingredient wash",
  ]
    .join(" ")
    .split(" "),
);

/** Titles alone, but "soy sauce" and "pizza dough" are ingredients. */
const LONE_COMPONENTS = new Set([
  "sauce",
  "dressing",
  "dough",
  "rub",
  "seasoning",
]);

/**
 * "For the Sauce" or "Filling" above more ingredients, with no colon to say
 * it is a title. Where a site ticks its ingredients, the unticked lines are.
 */
const isBareTitle = (blocks: Block[], at: number): boolean => {
  const block = blocks[at];
  const next = blocks[at + 1];
  if (
    block.type !== "paragraph" ||
    next === undefined ||
    next.type === "heading" ||
    /[,.;!?]/.test(block.text) ||
    wordsIn(block.text).length > 8 ||
    startsWithAmount(block.text)
  ) {
    return false;
  }
  if (next.type === "item" && next.ticked) {
    return true;
  }
  if (/^(?:for|to)\s+(?:the\s+)?\p{L}/iu.test(block.text)) {
    return true;
  }
  const title = withoutAsides(block.text).replace(/\s+optional$/i, "");
  if (title.length > 3 && title === title.toUpperCase()) {
    return next.text !== next.text.toUpperCase();
  }
  const name = words(title);
  const last = name[name.length - 1]?.word;
  return (
    startsWithAmount(next.text) &&
    (COMPONENTS.has(last) || (name.length === 1 && LONE_COMPONENTS.has(last)))
  );
};

type Heading = { text: string; level: number };

// Typed headings sit below any real one; one that names a section ("Method:")
// outranks one that names a group ("For the sauce:").
const TYPED_SECTION = 7;
const TYPED_GROUP = 8;

/**
 * The heading a block acts as. Many recipes type theirs as plain or bold
 * text: "Ingredients", "**Method**", "For the sauce:".
 */
const headingAt = (blocks: Block[], at: number): Heading | null => {
  const block = blocks[at];
  if (block.type === "heading") {
    return { text: block.text.replace(/\s*:$/, ""), level: block.level };
  }
  const next = blocks[at + 1];
  if (
    block.text.length > 60 ||
    startsWithAmount(block.text) ||
    isFact(block.text)
  ) {
    return null;
  }
  const text = block.text.replace(/\s*:$/, "");
  const hasColon = text !== block.text;
  const isKnown = kindOf(text) !== "other" || NUMBERED_STEP.test(text);
  if (block.type === "item") {
    // "- **Shrimp & cure**" above plain amounts names them.
    const isLabel =
      block.bold &&
      !block.ordered &&
      next?.type === "item" &&
      !next.bold &&
      startsWithAmount(next.text);
    if ((!hasColon && !isLabel) || pointsUnder(blocks, at) > 0) {
      return null;
    }
  } else {
    const isBoldTitle =
      block.bold &&
      !/[.!?]$/.test(text) &&
      next !== undefined &&
      (!(next.type === "paragraph" && next.bold) ||
        (NUMBERED.test(text) && !NUMBERED.test(next.text)));
    const isLoneName =
      (isKnown && !withoutAsides(text).includes(" ")) ||
      /^\p{L}+(?:['’]s)? notes?$/iu.test(text);
    if (!hasColon && !isBoldTitle && !isLoneName) {
      return null;
    }
  }
  return { text, level: isKnown ? TYPED_SECTION : TYPED_GROUP };
};

/** "Ingredients", "Method:" or "Step 2": says where a section starts. */
export const sectionLabel = (text: string): boolean =>
  /^step\s*\d+\W*$/i.test(text) ||
  (wordsIn(text).length <= 3 && kindOf(text.replace(/\s*:$/, "")) !== "other");

/** What an unexplained heading beside the ingredients or steps holds. */
const kindOfContent = (blocks: Block[], from: number): Kind => {
  const lines: Block[] = [];
  for (let at = from; at < blocks.length && !headingAt(blocks, at); at++) {
    lines.push(blocks[at]);
  }
  const amounts = lines.filter(({ text }) => startsWithAmount(text)).length;
  if (amounts > 0 && amounts * 2 >= lines.length) {
    return "ingredients";
  }
  return lines.some((line) => line.type === "item" && line.ordered)
    ? "steps"
    : "other";
};

const splitStep = (
  text: string,
  mentions: Mention[],
  durations: Duration[],
  amounts: StepAmount[],
): StepPart[] => {
  const marks: { start: number; end: number; part: StepPart }[] = [];
  const mark = (start: number, end: number, part: StepPart) =>
    marks.push({ start, end, part });
  for (const duration of durations) {
    const { start, end } = duration;
    mark(start, end, { kind: "time", text: text.slice(start, end), duration });
  }
  const counted = new Set<Mention>();
  for (const { start, end, fixed } of amounts) {
    // "2 eggs" runs into the ingredient, so the two are one piece.
    const mention = mentions.find((m) => m.start < end && m.end > start);
    if (mention) {
      counted.add(mention);
      mark(start, Math.max(end, mention.end), {
        kind: "ingredient",
        text: text.slice(start, Math.max(end, mention.end)),
        ingredient: mention.ingredient,
        counted: !fixed,
      });
    } else {
      mark(start, end, { kind: "amount", text: text.slice(start, end), fixed });
    }
  }
  for (const mention of mentions) {
    if (!counted.has(mention)) {
      const { start, end, ingredient } = mention;
      mark(start, end, {
        kind: "ingredient",
        text: text.slice(start, end),
        ingredient,
      });
    }
  }
  marks.sort((a, b) => a.start - b.start);
  const parts: StepPart[] = [];
  let at = 0;
  for (const { start, end, part } of marks) {
    if (start < at) {
      continue;
    }
    if (start > at) {
      parts.push({ kind: "text", text: text.slice(at, start) });
    }
    parts.push(part);
    at = end;
  }
  if (at < text.length) {
    parts.push({ kind: "text", text: text.slice(at) });
  }
  return parts;
};

/** A piece of a step at another size. */
export const partAt = (part: StepPart, scale: number): string =>
  (part.kind === "amount" && !part.fixed) ||
  (part.kind === "ingredient" && part.counted)
    ? scaleLine(part.text, scale)
    : part.text;

type Section = { level: number; kind: Kind; group?: string };

/** Both, once each, in document order. */
const merge = (a: Line[], b: Line[]): Line[] =>
  [...new Set([...a, ...b])].sort((x, y) => x.at - y.at);

type RawStep = { text: string; group?: string; details: string[] };

const toSteps = (lines: Line[]): RawStep[] => {
  const steps: RawStep[] = [];
  let numbered = false;
  let depth = 0;
  for (const { block, group } of lines) {
    const last = steps[steps.length - 1];
    // Bullets between numbered steps belong to the step above, however they
    // were indented.
    const isDetail =
      block.type === "item" &&
      (block.depth > depth ||
        (!block.ordered && !block.own && numbered && last?.group === group));
    if (isDetail && last) {
      last.details.push(block.text);
    } else {
      numbered = block.type === "item" && block.ordered;
      depth = block.type === "item" ? block.depth : 0;
      // "Step 1: Mix" typed on its own line; the page already says which step.
      const unlabelled = NUMBERED_STEP.exec(block.text)?.[1] ?? "";
      const text = unlabelled.length > 0 ? unlabelled : block.text;
      steps.push({ text: text.replace(/:$/, ""), group, details: [] });
    }
  }
  return steps;
};

/**
 * Sorts the document's lines into sections. Headings decide what each line
 * is; where they are missing, what the line says does.
 */
export const readSections = (blocks: Block[]) => {
  let ingredients: Line[] = [];
  let steps: Line[] = [];
  const loose: Line[] = [];
  const asides: Line[] = [];
  // "Serves 4" among the ingredients.
  const facts: Line[] = [];
  // Above every heading.
  const opening: Line[] = [];
  const notes: { heading: string; lines: Line[] }[] = [];

  // Each heading opens a section; a deeper heading inside ingredients or
  // steps ("## Sauce") names a group within it instead.
  const stack: Section[] = [];
  let looseGroup: string | undefined;
  let bareGroup: string | undefined;
  // A list item titling the sub-points under it, until they end.
  let title: { text: string; until: number } | undefined;

  // In the run of amounts a step lists.
  let isAmountOfStep = false;

  const openSection = ({ text, level }: Heading, at: number) => {
    bareGroup = undefined;
    let sibling: Section | undefined;
    while (stack.length > 0 && stack[stack.length - 1].level >= level) {
      sibling = stack.pop();
    }
    const numbered = NUMBERED_STEP.exec(text);
    if (numbered) {
      stack.push({ level, kind: "steps", group: numbered[1] || undefined });
      return;
    }
    const parent = stack[stack.length - 1]?.kind ?? "other";
    let kind = kindOf(text);
    // "Sauce ingredients" beside other ingredients is a group of them.
    let isGroup =
      kind === (sibling?.kind ?? parent) && wordsIn(text).length > 1;
    // "For serving" is more to buy, whichever level it was written at.
    const isIngredientsAside =
      kind === "aside" &&
      (parent === "ingredients" || sibling?.kind === "ingredients") &&
      /^for\b/i.test(text);
    if (
      (kind === "other" && (parent === "ingredients" || parent === "steps")) ||
      isIngredientsAside
    ) {
      kind = isIngredientsAside ? "ingredients" : parent;
      isGroup = true;
    } else if (
      kind === "other" &&
      sibling?.level === level &&
      (sibling.kind === "ingredients" || sibling.kind === "steps")
    ) {
      kind =
        sibling.kind === "steps" && NUMBERED.test(text)
          ? "steps"
          : kindOfContent(blocks, at + 1);
      isGroup = kind !== "other";
    }
    stack.push({ level, kind, group: isGroup ? text : undefined });
    if (kind === "aside" || kind === "other") {
      notes.push({ heading: text, lines: [] });
    }
  };

  blocks.forEach((block, at) => {
    const section = stack[stack.length - 1];
    const next = blocks[at + 1];
    // "Whisk together:" over a list of amounts is one step, not a title.
    const listsAmounts =
      section?.kind === "steps" &&
      block.type !== "heading" &&
      next?.type === "item" &&
      startsWithAmount(next.text) &&
      /:$/.test(block.text) &&
      wordsIn(block.text).length > 1 &&
      kindOf(NUMBERED_STEP.exec(block.text)?.[1] ?? block.text) === "other" &&
      !/^for\b/i.test(block.text);
    const heading = listsAmounts ? null : headingAt(blocks, at);
    if (heading) {
      const isLooseGroup =
        heading.level === TYPED_GROUP &&
        (!section || section.kind === "aside" || section.kind === "other");
      if (!isLooseGroup) {
        openSection(heading, at);
        looseGroup = undefined;
        return;
      }
      if (section?.kind !== "aside") {
        looseGroup = heading.text;
        return;
      }
    }
    if (block.type === "heading") {
      return;
    }
    if (section?.kind === "ingredients" && isBareTitle(blocks, at)) {
      bareGroup = block.text;
      return;
    }
    if (!listsAmounts && isListTitle(blocks, at)) {
      title = {
        text: block.text.replace(/\s*:$/, ""),
        until: at + pointsUnder(blocks, at),
      };
      if (section?.kind !== "aside") {
        return;
      }
    }
    const isPoint = title !== undefined && at <= title.until;
    let own = block;
    if (isPoint && own.type === "item") {
      // The title has become the group, so its points are lines of their own.
      own = { ...own, depth: Math.max(0, own.depth - 1), own: true };
    }
    isAmountOfStep =
      listsAmounts || (isAmountOfStep && startsWithAmount(block.text));
    if (isAmountOfStep && !listsAmounts && own.type === "item") {
      own = { ...own, depth: Math.max(own.depth, 1) };
    }
    const line: Line = {
      block: own,
      at,
      group:
        (isPoint ? title?.text : undefined) ??
        bareGroup ??
        section?.group ??
        looseGroup,
    };
    if (section?.kind === "ingredients") {
      (isFact(block.text) ? facts : ingredients).push(line);
    } else if (section?.kind === "steps") {
      steps.push(line);
    } else {
      if (section) {
        notes[notes.length - 1]?.lines.push(line);
      }
      (section?.kind === "aside" ? asides : loose).push(line);
      if (!section) {
        opening.push(line);
      }
    }
  });

  if (steps.length === 0) {
    const lines = [...ingredients, ...loose];
    const sorted = sortLines(
      (lines.length > 0 ? lines : asides).sort((a, b) => a.at - b.at),
    );
    steps = sorted.steps;
    ingredients =
      ingredients.length > 0
        ? ingredients.filter((line) => !steps.includes(line))
        : sorted.ingredients;
  } else if (ingredients.length === 0) {
    const firstStep = steps[0].at;
    ingredients = sortLines(loose).ingredients.filter(
      ({ at, block }) => at < firstStep || startsWithAmount(block.text),
    );
  }

  if (ingredients.some((line) => !opening.includes(line))) {
    // A first component written without headings, before the ones that have them.
    const first = sortLines(opening);
    const amounts = first.ingredients.filter(({ block }) =>
      startsWithAmount(block.text),
    );
    if (amounts.length > 1) {
      ingredients = merge(first.ingredients, ingredients);
      steps = merge(first.steps, steps);
    }
  }

  // Lines borrowed as steps or ingredients are not notes as well.
  const borrowed = new Set([...ingredients, ...steps]);
  return {
    ingredients,
    steps: toSteps(steps),
    /** What the recipe says before it starts: its name, an introduction. */
    before: [...opening, ...facts]
      .filter((line) => !borrowed.has(line))
      .map(({ block }) => block.text),
    notes: notes
      .map(({ heading, lines }) => ({
        heading,
        lines: lines
          .filter((line) => !borrowed.has(line))
          .map(({ block }) => block.text),
      }))
      .filter(({ lines }) => lines.length > 0),
  };
};

/** Turns a recipe document into its ingredients, steps and notes. */
export const readRecipeText = (markdown: string): ParsedRecipe => {
  const sections = readSections(readBlocks(markdown));
  const ingredients = sections.ingredients.flatMap(({ block, group }) =>
    splitCombined(amountFirst(block.text)).map((text): ParsedIngredient => ({
      text,
      group,
    })),
  );
  const match = createIngredientMatcher(ingredients.map(({ text }) => text));
  const read = (text: string) => {
    const mentions = match(text);
    const parts = splitStep(
      text,
      mentions,
      findDurations(text),
      findStepAmounts(text, mentions),
    );
    return { mentions, parts };
  };
  const steps = sections.steps.map((raw): ParsedStep => {
    const { title, text } = splitTitle(raw.text);
    const own = read(text);
    const details = raw.details.map(read);
    const mentions = [own, ...details].flatMap((part) => part.mentions);
    return {
      title,
      text,
      group: raw.group,
      details: raw.details,
      parts: own.parts,
      detailParts: details.map(({ parts }) => parts),
      ingredients: [...new Set(mentions.map(({ ingredient }) => ingredient))],
    };
  });
  return { ingredients, steps, notes: sections.notes };
};
