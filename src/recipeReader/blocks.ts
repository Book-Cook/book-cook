import { $isListItemNode, $isListNode, type ListNode } from "@lexical/list";
import { $isHeadingNode } from "@lexical/rich-text";
import { $isTableNode, type TableNode } from "@lexical/table";
import {
  $getRoot,
  $isElementNode,
  $isTextNode,
  createEditor,
  type LexicalNode,
} from "lexical";

import { endsRecipe, isClutter, isTickBox, resumesRecipe } from "./clutter";
import { readQuantity } from "./quantity";
import { splitRun } from "./runs";
import {
  importRecipeMarkdown,
  recipeEditorNodes,
} from "../components/TextEditor/textEditorConfig";

export type Block =
  | { type: "heading"; level: number; text: string }
  | {
      type: "item";
      ordered: boolean;
      depth: number;
      text: string;
      bold: boolean;
      /** Stands alone even if it follows a numbered item. */
      own?: boolean;
      /** Had a tick box, as only ingredients and steps do. */
      ticked?: boolean;
    }
  | { type: "paragraph"; text: string; bold: boolean };

/** Also drops the citation marks AI chats leave behind: "Salt[2][3]". */
const clean = (text: string): string =>
  text
    .replace(/\[\d{1,2}\]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const isAllBold = (nodes: LexicalNode[]): boolean => {
  const texts = nodes
    .flatMap((node) => ($isElementNode(node) ? node.getAllTextNodes() : [node]))
    .filter((node) => clean(node.getTextContent()));
  return (
    texts.length > 0 &&
    texts.every((node) => $isTextNode(node) && node.hasFormat("bold"))
  );
};

const listBlocks = (list: ListNode, depth: number, out: Block[]): void => {
  for (const item of list.getChildren()) {
    if (!$isListItemNode(item)) {
      continue;
    }
    const content = item.getChildren().filter((child) => !$isListNode(child));
    const own = clean(content.map((child) => child.getTextContent()).join(""));
    if (own) {
      out.push({
        type: "item",
        ordered: list.getListType() === "number",
        depth,
        text: own,
        bold: isAllBold(content),
      });
    }
    for (const child of item.getChildren()) {
      if ($isListNode(child)) {
        listBlocks(child, depth + 1, out);
      }
    }
  }
};

/** One line per row, amount first whichever column it is in. */
const tableBlocks = (table: TableNode): Block[] => {
  const rows = table
    .getChildren()
    .filter($isElementNode)
    .map((row) =>
      row
        .getChildren()
        .map((cell) => clean(cell.getTextContent()))
        .filter(Boolean),
    )
    .filter((cells) => cells.length > 0);
  const hasAmount = (cells: string[]) =>
    cells.some((cell) => readQuantity(cell) !== null);
  const body = rows.length > 1 && !hasAmount(rows[0]) ? rows.slice(1) : rows;
  return body.map((cells) => {
    const amount = cells.findIndex((cell) => readQuantity(cell) !== null);
    const ordered =
      amount > 0
        ? [cells[amount], ...cells.filter((_, at) => at !== amount)]
        : cells;
    return {
      type: "item",
      ordered: false,
      depth: 0,
      text: ordered.join(" "),
      bold: false,
    };
  });
};

const TYPED_BULLET = /^(?:[•◦▪‣·*–—-]|\[[ x]?\]|[▢☐□◻⬜])\s+/i;
const TICKED = /^[▢☐□◻⬜]\s/;
const TYPED_NUMBER = /^\d{1,2}[.)]\s+(?=\D|\d)/;

/** Text pasted from elsewhere often has typed bullets instead of a list. */
const paragraphBlock = (text: string, bold: boolean): Block => {
  const bullet = TYPED_BULLET.exec(text);
  const number = TYPED_NUMBER.exec(text);
  // "**1. Dough**" is a title that happens to be numbered.
  const marker = bullet ?? (bold ? null : number);
  return marker
    ? {
        type: "item",
        ordered: !bullet,
        depth: 0,
        text: text.slice(marker[0].length),
        bold,
        ticked: TICKED.test(text),
      }
    : { type: "paragraph", text, bold };
};

const lineBlocks = (text: string, bold: boolean, isFirst: boolean): Block[] => {
  const run = splitRun(text);
  if (!run) {
    return [paragraphBlock(text, bold)];
  }
  const lines: Block[] = run.items.map((item) => ({
    type: "item",
    ordered: false,
    depth: 0,
    text: item,
    bold: false,
  }));
  if (run.title) {
    // The first line names the dish; a later one names a part of it.
    const text = isFirst ? run.title : `${run.title}:`;
    lines.unshift({ type: "paragraph", text, bold });
  }
  // The method usually follows on the same line, one sentence per step.
  const steps = run.rest?.split(/(?<=[.!?])\s+(?=\p{L})/u) ?? [];
  return [
    ...lines,
    ...steps.map((step): Block => ({ type: "paragraph", text: step, bold })),
  ];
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
    } else if ($isTableNode(node)) {
      out.push(...tableBlocks(node));
    } else if ($isElementNode(node) && !node.isInline()) {
      const bold = isAllBold(node.getChildren());
      for (const line of node.getTextContent().split("\n")) {
        if (clean(line)) {
          out.push(...lineBlocks(clean(line), bold, out.length === 0));
        }
      }
    }
  }
  return out;
};

/** Joins a tick box to the line it belongs to and drops what the site added. */
const withoutClutter = (blocks: Block[]): Block[] => {
  const out: Block[] = [];
  let ticked = false;
  let ended = false;
  for (const block of blocks) {
    if (block.type === "heading" || resumesRecipe(block.text)) {
      ended = false;
    } else if (
      ended ||
      (block.type === "paragraph" && endsRecipe(block.text))
    ) {
      ended = true;
      continue;
    }
    if (block.type !== "heading" && isTickBox(block.text)) {
      ticked = true;
      continue;
    }
    if (block.type === "heading" || !isClutter(block.text)) {
      out.push(
        ticked && block.type === "paragraph"
          ? { ...block, type: "item", ordered: false, depth: 0, ticked }
          : block,
      );
    }
    ticked = false;
  }
  return out;
};

/** Reads the markdown exactly as the editor does, so both see the same document. */
export const readBlocks = (markdown: string): Block[] => {
  const editor = createEditor({
    namespace: "RecipeReader",
    nodes: recipeEditorNodes,
    onError: (error: Error) => {
      throw error;
    },
  });
  editor.update(() => importRecipeMarkdown(markdown), { discrete: true });
  return withoutClutter(editor.read(() => toBlocks($getRoot().getChildren())));
};
