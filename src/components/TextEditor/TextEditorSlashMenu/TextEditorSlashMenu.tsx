import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { clsx } from "clsx";
import type { LexicalEditor } from "lexical";
import {
  $getNodeByKey,
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  COMMAND_PRIORITY_CRITICAL,
  INSERT_PARAGRAPH_COMMAND,
  KEY_ARROW_DOWN_COMMAND,
  KEY_ARROW_UP_COMMAND,
  KEY_ENTER_COMMAND,
  KEY_ESCAPE_COMMAND,
  KEY_TAB_COMMAND,
} from "lexical";

import type { SlashOption } from "./slashOptions";
import { filterSlashOptions } from "./slashOptions";
import styles from "./TextEditorSlashMenu.module.css";
import type { SlashQuery } from "./useSlashQuery";
import { useSlashQuery } from "./useSlashQuery";

/** Places the menu by the slash itself, so it stays put while filtering. */
const slashAnchor = (editor: LexicalEditor, { key, start }: SlashQuery) => {
  const element = editor.getElementByKey(key);
  return {
    contextElement: element ?? undefined,
    getBoundingClientRect: (): DOMRect => {
      const root = editor.getElementByKey(key);
      const text =
        root &&
        document.createTreeWalker(root, NodeFilter.SHOW_TEXT).nextNode();
      if (!text || (text.textContent?.length ?? 0) <= start) {
        return root?.getBoundingClientRect() ?? new DOMRect();
      }
      const range = document.createRange();
      range.setStart(text, start);
      range.setEnd(text, start + 1);
      return range.getBoundingClientRect();
    },
  };
};

type SlashListProps = {
  slash: SlashQuery;
  options: SlashOption[];
  onClose: () => void;
};

/** The open menu. Focus never leaves the editor; it only borrows its keys. */
const SlashList = ({ slash, options, onClose }: SlashListProps) => {
  const [editor] = useLexicalComposerContext();
  const id = useId();
  const [active, setActive] = useState(0);
  const activeRef = useRef<HTMLDivElement>(null);
  const { key, start, query } = slash;

  const [shownQuery, setShownQuery] = useState(query);
  if (shownQuery !== query) {
    setShownQuery(query);
    setActive(0);
  }

  const apply = (option: SlashOption): void => {
    onClose();
    editor.update(() => {
      const node = $getNodeByKey(key);
      const selection = $getSelection();
      if ($isTextNode(node) && $isRangeSelection(selection)) {
        const end = start + 1 + query.length;
        selection.setTextNodeRange(node, start, node, end);
        selection.removeText();
      }
      option.run(editor);
    });
  };

  const latest = useRef({ active, options, apply, onClose });
  useEffect(() => {
    latest.current = { active, options, apply, onClose };
  });

  useEffect(() => {
    const move =
      (step: number) =>
      (event: KeyboardEvent): boolean => {
        event.preventDefault();
        const { length } = latest.current.options;
        setActive((index) => (index + step + length) % length);
        return true;
      };
    const choose = (event?: KeyboardEvent | null): boolean => {
      if (event?.shiftKey || event?.isComposing) {
        return false;
      }
      event?.preventDefault();
      latest.current.apply(latest.current.options[latest.current.active]);
      return true;
    };
    const priority = COMMAND_PRIORITY_CRITICAL;
    const stops = [
      editor.registerCommand(KEY_ARROW_DOWN_COMMAND, move(1), priority),
      editor.registerCommand(KEY_ARROW_UP_COMMAND, move(-1), priority),
      editor.registerCommand(KEY_ENTER_COMMAND, choose, priority),
      editor.registerCommand(KEY_TAB_COMMAND, choose, priority),
      // Android keyboards send Enter as text input, not as a key.
      editor.registerCommand(
        INSERT_PARAGRAPH_COMMAND,
        () => choose(),
        priority,
      ),
      editor.registerCommand(
        KEY_ESCAPE_COMMAND,
        (event) => {
          event.preventDefault();
          latest.current.onClose();
          return true;
        },
        priority,
      ),
    ];
    return () => stops.forEach((stop) => stop());
  }, [editor]);

  const optionId = (index: number): string => `${id}-${index}`;
  const activeId = optionId(active);

  useEffect(() => {
    const root = editor.getRootElement();
    root?.setAttribute("aria-controls", id);
    root?.setAttribute("aria-activedescendant", activeId);
    return () => {
      root?.removeAttribute("aria-controls");
      root?.removeAttribute("aria-activedescendant");
    };
  }, [editor, id, activeId]);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeId, query]);

  const anchor = useMemo(
    () => slashAnchor(editor, { key, start, query: "" }),
    [editor, key, start],
  );

  return (
    <Popover.Root open onOpenChange={(open) => !open && onClose()}>
      <Popover.Portal>
        <Popover.Positioner
          className={styles.positioner}
          anchor={anchor}
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
        >
          <Popover.Popup
            id={id}
            className={styles.menu}
            role="listbox"
            aria-label="Blocks"
            initialFocus={false}
            finalFocus={false}
            // Keeps the caret, and the phone keyboard, where they are.
            onMouseDown={(event) => event.preventDefault()}
          >
            {options.map((option, index) => (
              <div
                key={option.title}
                id={optionId(index)}
                ref={index === active ? activeRef : undefined}
                role="option"
                aria-selected={index === active}
                className={clsx(
                  styles.item,
                  index === active && styles.selected,
                )}
                // Not on enter: rows also slide under a resting mouse.
                onMouseMove={() => setActive(index)}
                onClick={() => apply(option)}
              >
                <span className={styles.icon}>{option.icon}</span>
                {option.title}
              </div>
            ))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
};

/** Type "/" at the start of a line or after a space to change the block. */
export const SlashMenu = () => {
  const { slash, close } = useSlashQuery();
  const query = slash?.query;
  const options = useMemo(
    () => (query === undefined ? [] : filterSlashOptions(query)),
    [query],
  );
  return slash && options.length > 0 ? (
    <SlashList slash={slash} options={options} onClose={close} />
  ) : null;
};
