import { $isListItemNode, $isListNode, type ListNode } from "@lexical/list";
import { $isHeadingNode } from "@lexical/rich-text";
import { $getRoot, $isElementNode, createEditor, type LexicalNode } from "lexical";

import { findDurations, type Duration } from "./durations";
import { createIngredientMatcher, type Mention } from "./ingredients";
import { words } from "./words";

import {
  importRecipeMarkdown,
  recipeEditorNodes,
} from "../../TextEditor/textEditorConfig";

export type CookIngredient = { text: string; group?: string };

/** A piece of a step's text: plain, an ingredient it uses, or a time. */
export type StepPart =
  | { kind: "text"; text: string }
  | { kind: "ingredient"; text: string; ingredient: number }
  | { kind: "time"; text: string; duration: Duration };

export type CookStep = {
  text: string;
  group?: string;
  /** Sub-points written under the step. */
  details: string[];
  parts: StepPart[];
  /** Indexes into the recipe's ingredients, in the order the step uses them. */
  ingredients: number[];
};

export type CookNote = { heading: string; lines: string[] };

export type CookRecipe = {
  ingredients: CookIngredient[];
  steps: CookStep[];
  notes: CookNote[];
};

type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "item"; ordered: boolean; depth: number; text: string }
  | { type: "paragraph"; text: string };

const clean = (text: string) => text.replace(/\s+/g, " ").trim();

const listBlocks = (list: ListNode, depth: number, out: Block[]) => {
  for (const item of list.getChildren()) {
    if (!$isListItemNode(item)) {
      continue;
    }
    const own = item
      .getChildren()
      .filter((child) => !$isListNode(child))
      .map((child) => child.getTextContent())
      .join("");
    if (clean(own)) {
      out.push({
        type: "item",
        ordered: list.getListType() === "number",
        depth,
        text: clean(own),
      });
    }
    for (const child of item.getChildren()) {
      if ($isListNode(child)) {
        listBlocks(child, depth + 1, out);
      }
    }
  }
};

const toBlocks = (nodes: LexicalNode[]): Block[] => {
  const out: Block[] = [];
  for (const node of nodes) {
    if ($isHeadingNode(node)) {
      out.push({
        type: "heading",
        level: Number(node.getTag().slice(1)),
        text: clean(node.getTextContent()),
      });
    } else if ($isListNode(node)) {
      listBlocks(node, 0, out);
    } else if ($isElementNode(node) && !node.isInline()) {
      const text = clean(node.getTextContent());
      if (text) {
        out.push({ type: "paragraph", text });
      }
    }
  }
  return out;
};

/** Reads the markdown exactly as the editor does, so cook mode sees the same document. */
const readBlocks = (markdown: string): Block[] => {
  const editor = createEditor({
    namespace: "CookMode",
    nodes: recipeEditorNodes,
    onError: (error: Error) => {
      throw error;
    },
  });
  editor.update(() => importRecipeMarkdown(markdown), { discrete: true });
  return editor.read(() => toBlocks($getRoot().getChildren()));
};

type Kind = "ingredients" | "steps" | "other";

const INGREDIENT_HEADINGS = new Set(["ingredient", "need", "shopping"]);
const STEP_HEADINGS = new Set([
  "step",
  "instruction",
  "direction",
  "method",
  "preparation",
  "procedure",
  "how",
]);
/** Never a group of steps, even under a steps heading. */
const ASIDE_HEADINGS = new Set([
  "note",
  "tip",
  "variation",
  "storage",
  "store",
  "serving",
  "equipment",
  "nutrition",
  "substitution",
]);

const kindOf = (heading: string): Kind | "aside" => {
  const found = words(heading).map(({ word }) => word);
  if (found.some((word) => INGREDIENT_HEADINGS.has(word))) {
    return "ingredients";
  }
  if (found.some((word) => STEP_HEADINGS.has(word))) {
    return "steps";
  }
  return found.some((word) => ASIDE_HEADINGS.has(word)) ? "aside" : "other";
};

/** "For the sauce:" on its own line names a group, as a heading would. */
const asGroupLabel = (text: string) =>
  text.endsWith(":") && text.length <= 60 ? text.slice(0, -1).trim() : null;

const splitStep = (
  text: string,
  mentions: Mention[],
  durations: Duration[],
): StepPart[] => {
  const marks = [
    ...durations.map((duration) => ({ ...duration, duration })),
    ...mentions,
  ].sort((a, b) => a.start - b.start);
  const parts: StepPart[] = [];
  let at = 0;
  for (const mark of marks) {
    if (mark.start < at) {
      continue;
    }
    if (mark.start > at) {
      parts.push({ kind: "text", text: text.slice(at, mark.start) });
    }
    const slice = text.slice(mark.start, mark.end);
    parts.push(
      "duration" in mark
        ? { kind: "time", text: slice, duration: mark.duration }
        : { kind: "ingredient", text: slice, ingredient: mark.ingredient },
    );
    at = mark.end;
  }
  if (at < text.length) {
    parts.push({ kind: "text", text: text.slice(at) });
  }
  return parts;
};

/**
 * Turns a recipe document into what cook mode walks through. Headings decide
 * what each list is; a document without them still works, with numbered
 * lists read as steps and the bullets before them as ingredients.
 */
export const readCookRecipe = (markdown: string): CookRecipe => {
  const blocks = readBlocks(markdown);
  const ingredients: CookIngredient[] = [];
  const rawSteps: { text: string; group?: string; details: string[] }[] = [];
  const notes: CookNote[] = [];
  const loose: Block[] = [];

  // Each heading opens a section; a deeper heading inside ingredients or
  // steps ("## Sauce") names a group within it instead.
  const stack: { level: number; kind: Kind; group?: string }[] = [];
  let group: string | undefined;
  for (const block of blocks) {
    if (block.type === "heading") {
      while (stack.length > 0 && stack[stack.length - 1].level >= block.level) {
        stack.pop();
      }
      const found = kindOf(block.text);
      const own = found === "aside" ? "other" : found;
      const parent = stack[stack.length - 1];
      const inherits =
        found === "other" && parent !== undefined && parent.kind !== "other";
      stack.push({
        level: block.level,
        kind: inherits ? parent.kind : own,
        group: inherits ? block.text : undefined,
      });
      group = stack[stack.length - 1].group;
      if (!inherits && own === "other") {
        notes.push({ heading: block.text, lines: [] });
      }
      continue;
    }

    const section = stack[stack.length - 1];
    const label = asGroupLabel(block.text);
    if (!section || section.kind === "other") {
      // Kept in case the document has no headings that say what it holds.
      loose.push(block);
    }
    if (!section) {
      continue;
    }
    if (section.kind === "other") {
      notes[notes.length - 1]?.lines.push(block.text);
    } else if (label) {
      group = label;
    } else if (section.kind === "ingredients") {
      ingredients.push({ text: block.text, group });
    } else if (block.type === "item" && block.depth > 0 && rawSteps.length > 0) {
      rawSteps[rawSteps.length - 1].details.push(block.text);
    } else {
      rawSteps.push({ text: block.text, group, details: [] });
    }
  }

  if (rawSteps.length === 0) {
    rawSteps.push(
      ...loose
        .filter((block) => block.type === "item" && block.ordered)
        .map((block) => ({ text: block.text, details: [] })),
    );
  }
  if (ingredients.length === 0) {
    ingredients.push(
      ...loose
        .filter((block) => block.type === "item" && !block.ordered)
        .map((block) => ({ text: block.text })),
    );
  }
  // Lines borrowed as steps or ingredients are not notes as well.
  const borrowed = new Set([
    ...rawSteps.map(({ text }) => text),
    ...ingredients.map(({ text }) => text),
  ]);
  for (const note of notes) {
    note.lines = note.lines.filter((line) => !borrowed.has(line));
  }

  const match = createIngredientMatcher(ingredients.map(({ text }) => text));
  const steps = rawSteps.map((step): CookStep => {
    const mentions = match(step.text);
    return {
      ...step,
      parts: splitStep(step.text, mentions, findDurations(step.text)),
      ingredients: [...new Set(mentions.map(({ ingredient }) => ingredient))],
    };
  });

  return {
    ingredients,
    steps,
    notes: notes.filter((note) => note.lines.length > 0),
  };
};
