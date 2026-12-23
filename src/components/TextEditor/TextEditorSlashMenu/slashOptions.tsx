import type { ReactNode } from "react";
import {
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
} from "@lexical/list";
import { INSERT_HORIZONTAL_RULE_COMMAND } from "@lexical/react/LexicalHorizontalRuleNode";
import { $createHeadingNode, $createQuoteNode } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import {
  ListBulletsIcon,
  ListNumbersIcon,
  MinusIcon,
  QuotesIcon,
  TextHOneIcon,
  TextHThreeIcon,
  TextHTwoIcon,
  TextTIcon,
} from "@phosphor-icons/react";
import type { ElementNode, LexicalEditor } from "lexical";
import {
  $createParagraphNode,
  $getSelection,
  $isRangeSelection,
} from "lexical";

export type SlashOption = {
  title: string;
  icon: ReactNode;
  keywords: string[];
  /** Runs inside an editor update. */
  run: (editor: LexicalEditor) => void;
};

const setBlock = (createBlock: () => ElementNode): void => {
  const selection = $getSelection();
  if ($isRangeSelection(selection)) {
    $setBlocksType(selection, createBlock);
  }
};

const ICON_SIZE = 18;

const OPTIONS: SlashOption[] = [
  {
    title: "Text",
    icon: <TextTIcon size={ICON_SIZE} />,
    keywords: ["paragraph", "normal", "plain"],
    run: () => setBlock($createParagraphNode),
  },
  {
    title: "Heading 1",
    icon: <TextHOneIcon size={ICON_SIZE} />,
    keywords: ["h1", "title"],
    run: () => setBlock(() => $createHeadingNode("h1")),
  },
  {
    title: "Heading 2",
    icon: <TextHTwoIcon size={ICON_SIZE} />,
    keywords: ["h2", "subtitle"],
    run: () => setBlock(() => $createHeadingNode("h2")),
  },
  {
    title: "Heading 3",
    icon: <TextHThreeIcon size={ICON_SIZE} />,
    keywords: ["h3"],
    run: () => setBlock(() => $createHeadingNode("h3")),
  },
  {
    title: "Bulleted list",
    icon: <ListBulletsIcon size={ICON_SIZE} />,
    keywords: ["ul", "unordered", "ingredients"],
    run: (editor) =>
      editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined),
  },
  {
    title: "Numbered list",
    icon: <ListNumbersIcon size={ICON_SIZE} />,
    keywords: ["ol", "ordered", "steps", "method"],
    run: (editor) =>
      editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined),
  },
  {
    title: "Quote",
    icon: <QuotesIcon size={ICON_SIZE} />,
    keywords: ["blockquote", "tip", "note", "callout"],
    run: () => setBlock($createQuoteNode),
  },
  {
    title: "Divider",
    icon: <MinusIcon size={ICON_SIZE} />,
    keywords: ["hr", "rule", "line", "separator"],
    run: (editor) =>
      editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined),
  },
];

const squash = (text: string): string => text.toLowerCase().replace(/\s/g, "");

/** 0 is the best match, null no match: title, then a word in it, then a keyword. */
const rank = (
  { title, keywords }: SlashOption,
  query: string,
): number | null => {
  if (squash(title).startsWith(query)) {
    return 0;
  }
  if (title.split(" ").some((word) => squash(word).startsWith(query))) {
    return 1;
  }
  return keywords.some((keyword) => keyword.startsWith(query)) ? 2 : null;
};

/** Options matching what was typed after the slash, best match first. */
export const filterSlashOptions = (text: string): SlashOption[] => {
  const query = squash(text);
  return OPTIONS.map((option) => ({ option, score: rank(option, query) }))
    .filter(({ score }) => score !== null)
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0))
    .map(({ option }) => option);
};
