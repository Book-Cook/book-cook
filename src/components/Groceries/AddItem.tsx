import { useState } from "react";
import { PlusIcon } from "@phosphor-icons/react";

import { MAX_ITEM_LENGTH } from "src/utils/groceryOps";
import styles from "./Groceries.module.css";

const MAX_PASTED = 50;

/** A pasted list is one item per line, without its bullets or check boxes. */
const itemsIn = (text: string): string[] =>
  text
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*(?:[-*•◦▪☐☑✓]\s*)+(?:\[[ x]?\]\s*)?/i, "")
        .trim()
        .slice(0, MAX_ITEM_LENGTH),
    )
    .filter(Boolean)
    .slice(0, MAX_PASTED);

export const AddItem = ({ onAdd }: { onAdd: (items: string[]) => void }) => {
  const [text, setText] = useState("");
  return (
    <form
      className={styles.add}
      onSubmit={(event) => {
        event.preventDefault();
        onAdd(itemsIn(text));
        setText("");
      }}
    >
      <PlusIcon size={18} aria-hidden="true" />
      <input
        className={styles.addInput}
        aria-label="Add an item"
        placeholder="Add an item"
        autoComplete="off"
        enterKeyHint="done"
        maxLength={MAX_ITEM_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onPaste={(event) => {
          const items = itemsIn(event.clipboardData.getData("text/plain"));
          if (items.length > 1) {
            event.preventDefault();
            onAdd(items);
          }
        }}
      />
    </form>
  );
};
