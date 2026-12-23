import { ListItemNode, ListNode } from "@lexical/list";
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  HEADING,
  ORDERED_LIST,
  QUOTE,
  TEXT_FORMAT_TRANSFORMERS,
  UNORDERED_LIST,
} from "@lexical/markdown";
import { HorizontalRuleNode } from "@lexical/react/LexicalHorizontalRuleNode";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { TableCellNode, TableNode, TableRowNode } from "@lexical/table";
import type { ElementNode } from "lexical";

import { HR_TRANSFORMER, TABLE_TRANSFORMER } from "./markdownExtensions";

export const recipeEditorNodes = [
  HeadingNode,
  QuoteNode,
  ListNode,
  ListItemNode,
  HorizontalRuleNode,
  TableNode,
  TableCellNode,
  TableRowNode,
];

/** Full transformer list — used for markdown import ($convertFromMarkdownString) and export. */
export const recipeTransformers = [
  TABLE_TRANSFORMER,
  HR_TRANSFORMER,
  HEADING,
  QUOTE,
  ORDERED_LIST,
  UNORDERED_LIST,
  ...TEXT_FORMAT_TRANSFORMERS,
];

/** Shortcut transformers for MarkdownShortcutPlugin; tables have no typing shortcut. */
export const recipeShortcutTransformers = [
  HR_TRANSFORMER,
  HEADING,
  QUOTE,
  ORDERED_LIST,
  UNORDERED_LIST,
  ...TEXT_FORMAT_TRANSFORMERS,
];

export const importRecipeMarkdown = (
  markdown: string,
  node?: ElementNode,
): void => {
  $convertFromMarkdownString(markdown, recipeTransformers, node, true);
};

export const exportRecipeMarkdown = (): string =>
  $convertToMarkdownString(recipeTransformers, undefined, true);
