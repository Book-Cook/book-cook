import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import styles from "./EmojiPicker.module.css";
import { FOOD_EMOJIS, type FoodEmoji } from "./foodEmojis";
import { searchEmojis, suggestEmojis } from "./searchEmojis";

export type EmojiPickerProps = {
  selected: string;
  /** The recipe's title; emojis that suit it come first. */
  title: string;
  columns: number;
  onPick: (emoji: string) => void;
  searchRef?: React.RefObject<HTMLInputElement | null>;
};

/**
 * Searchable food emojis. Focus stays in the search field while the arrow keys
 * move through the grid, so typing and choosing never need the mouse.
 */
export const EmojiPicker = ({
  selected,
  title,
  columns,
  onPick,
  searchRef,
}: EmojiPickerProps): React.ReactElement => {
  const id = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  // The pointer also moves the highlight, but must never scroll the grid.
  const movedByKey = useRef(false);

  const options = useMemo((): FoodEmoji[] => {
    if (query.trim()) {
      return searchEmojis(query);
    }
    const suggested = suggestEmojis(title, columns);
    return [
      ...suggested,
      ...FOOD_EMOJIS.filter((item) => !suggested.includes(item)),
    ];
  }, [query, title, columns]);
  const highlighted = options[active];

  useLayoutEffect(() => {
    if (!movedByKey.current) {
      return;
    }
    movedByKey.current = false;
    document
      .getElementById(`${id}-${active}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, id]);

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ): void => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (highlighted) {
        onPick(highlighted.emoji);
      }
      return;
    }
    const hasModifier =
      event.shiftKey || event.altKey || event.metaKey || event.ctrlKey;
    const step = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: columns,
      ArrowUp: -columns,
    }[event.key];
    if (step && !hasModifier && highlighted) {
      event.preventDefault();
      if (options[active + step]) {
        movedByKey.current = true;
        setActive(active + step);
      }
    }
  };

  return (
    <div
      className={styles.picker}
      style={{ "--emoji-columns": columns } as React.CSSProperties}
    >
      <input
        ref={searchRef}
        className={styles.input}
        value={query}
        placeholder="Search"
        aria-label="Search emoji"
        role="combobox"
        aria-expanded="true"
        aria-controls={`${id}-list`}
        aria-activedescendant={highlighted ? `${id}-${active}` : undefined}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          scrollRef.current?.scrollTo({ top: 0 });
        }}
        onKeyDown={handleKeyDown}
      />
      <div
        ref={scrollRef}
        id={`${id}-list`}
        className={styles.scroll}
        role="listbox"
        aria-label="Emoji"
      >
        {options.map(({ emoji, name }, index) => (
          <button
            key={emoji}
            id={`${id}-${index}`}
            type="button"
            role="option"
            tabIndex={-1}
            className={styles.option}
            aria-label={name}
            aria-selected={emoji === selected}
            data-active={index === active || undefined}
            onPointerMove={() => setActive(index)}
            // Keeps focus, and a phone's keyboard, where it was.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(emoji)}
          >
            {emoji}
          </button>
        ))}
        {options.length === 0 && (
          <p className={styles.empty} role="status">
            No matches
          </p>
        )}
      </div>
    </div>
  );
};
