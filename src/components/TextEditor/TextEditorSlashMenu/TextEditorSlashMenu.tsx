import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
} from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { INSERT_HORIZONTAL_RULE_COMMAND } from "@lexical/react/LexicalHorizontalRuleNode";
import {
  LexicalTypeaheadMenuPlugin,
  MenuOption,
  useBasicTypeaheadTriggerMatch,
} from "@lexical/react/LexicalTypeaheadMenuPlugin";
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
import { clsx } from "clsx";
import type { ElementNode, LexicalEditor, TextNode } from "lexical";
import {
  $createParagraphNode,
  $getSelection,
  $isRangeSelection,
} from "lexical";
import * as ReactDOM from "react-dom";

import styles from "./TextEditorSlashMenu.module.css";

class SlashOption extends MenuOption {
  constructor(
    public title: string,
    public description: string,
    public icon: ReactNode,
    public keywords: string[],
    /** Runs inside an editor update. */
    public run: (editor: LexicalEditor) => void,
  ) {
    super(title);
  }
}

const setBlock = (createBlock: () => ElementNode) => {
  const selection = $getSelection();
  if ($isRangeSelection(selection)) {
    $setBlocksType(selection, createBlock);
  }
};

const ICON_SIZE = 18;

const OPTIONS = [
  new SlashOption(
    "Text",
    "Plain paragraph",
    <TextTIcon size={ICON_SIZE} />,
    ["paragraph", "normal", "plain"],
    () => setBlock($createParagraphNode),
  ),
  new SlashOption(
    "Heading 1",
    "Big section heading",
    <TextHOneIcon size={ICON_SIZE} />,
    ["h1", "title"],
    () => setBlock(() => $createHeadingNode("h1")),
  ),
  new SlashOption(
    "Heading 2",
    "Medium section heading",
    <TextHTwoIcon size={ICON_SIZE} />,
    ["h2", "subtitle"],
    () => setBlock(() => $createHeadingNode("h2")),
  ),
  new SlashOption(
    "Heading 3",
    "Small section heading",
    <TextHThreeIcon size={ICON_SIZE} />,
    ["h3"],
    () => setBlock(() => $createHeadingNode("h3")),
  ),
  new SlashOption(
    "Bulleted list",
    "Ingredients, notes",
    <ListBulletsIcon size={ICON_SIZE} />,
    ["ul", "unordered", "bullet", "ingredients"],
    (editor) => editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined),
  ),
  new SlashOption(
    "Numbered list",
    "Step-by-step method",
    <ListNumbersIcon size={ICON_SIZE} />,
    ["ol", "ordered", "steps", "method"],
    (editor) => editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined),
  ),
  new SlashOption(
    "Quote",
    "Tip or callout",
    <QuotesIcon size={ICON_SIZE} />,
    ["blockquote", "tip", "note"],
    () => setBlock($createQuoteNode),
  ),
  new SlashOption(
    "Divider",
    "Separate sections",
    <MinusIcon size={ICON_SIZE} />,
    ["hr", "rule", "line", "separator"],
    (editor) => editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined),
  ),
];

/** Options whose title or a keyword contains the query, in menu order. */
export const filterSlashOptions = (query: string) => {
  const q = query.trim().toLowerCase();
  return OPTIONS.filter((option) =>
    [option.title, ...option.keywords].some((term) =>
      term.toLowerCase().includes(q),
    ),
  );
};

export function SlashMenu() {
  const [editor] = useLexicalComposerContext();
  const [queryString, setQueryString] = useState<string | null>(null);
  const checkForSlash = useBasicTypeaheadTriggerMatch("/", { minLength: 0 });
  const options = useMemo(
    () => filterSlashOptions(queryString ?? ""),
    [queryString],
  );

  const onSelectOption = (
    option: SlashOption,
    nodeToRemove: TextNode | null,
    closeMenu: () => void,
  ) => {
    editor.update(() => {
      nodeToRemove?.remove();
      option.run(editor);
    });
    closeMenu();
  };

  return (
    <LexicalTypeaheadMenuPlugin<SlashOption>
      onQueryChange={setQueryString}
      onSelectOption={onSelectOption}
      triggerFn={checkForSlash}
      options={options}
      menuRenderFn={(
        anchorRef,
        { selectedIndex, selectOptionAndCleanUp, setHighlightedIndex },
      ) => {
        if (anchorRef.current == null || options.length === 0) {
          return null;
        }
        return ReactDOM.createPortal(
          <div className={styles.menu} role="listbox" aria-label="Blocks">
            <div className={styles.heading}>Basic blocks</div>
            {options.map((option, i) => (
              <button
                key={option.key}
                ref={(element) => option.setRefElement(element)}
                role="option"
                aria-selected={selectedIndex === i}
                className={clsx(
                  styles.item,
                  selectedIndex === i && styles.selected,
                )}
                onMouseEnter={() => setHighlightedIndex(i)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectOptionAndCleanUp(option)}
                type="button"
                tabIndex={-1}
              >
                <span className={styles.icon}>{option.icon}</span>
                <span className={styles.text}>
                  <span className={styles.title}>{option.title}</span>
                  <span className={styles.description}>
                    {option.description}
                  </span>
                </span>
              </button>
            ))}
          </div>,
          anchorRef.current,
        );
      }}
    />
  );
}
