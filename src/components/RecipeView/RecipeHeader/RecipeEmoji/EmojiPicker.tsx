import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";

import styles from "./EmojiPicker.module.css";
import { EMOJI_GROUPS, type EmojiGroup } from "./foodEmojis";
import { searchEmojis, suggestEmojis } from "./searchEmojis";

export type EmojiPickerProps = {
  selected: string;
  /** The recipe's title, which the first row of suggestions comes from. */
  title: string;
  columns: number;
  onPick: (emoji: string) => void;
  searchRef?: React.RefObject<HTMLInputElement | null>;
};

/** Where an arrow key leads from an option, moving by rows across groups. */
const nextIndex = (
  groups: EmojiGroup[],
  columns: number,
  current: number,
  key: string,
): number => {
  const rows: number[][] = [];
  let count = 0;
  for (const { emojis } of groups) {
    for (let start = 0; start < emojis.length; start += columns) {
      const length = Math.min(columns, emojis.length - start);
      rows.push(Array.from({ length }, (_, offset) => count + offset));
      count += length;
    }
  }
  if (key === "ArrowRight") {
    return Math.min(current + 1, count - 1);
  }
  if (key === "ArrowLeft") {
    return Math.max(current - 1, 0);
  }
  const row = rows.findIndex((indexes) => indexes.includes(current));
  const target = rows[row + (key === "ArrowDown" ? 1 : -1)];
  if (!target) {
    return current;
  }
  return target[Math.min(rows[row].indexOf(current), target.length - 1)];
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

  const groups = useMemo((): EmojiGroup[] => {
    if (query.trim()) {
      const emojis = searchEmojis(query);
      return emojis.length > 0 ? [{ label: "Results", emojis }] : [];
    }
    const suggested = suggestEmojis(title, columns);
    return suggested.length > 0
      ? [{ label: "Suggested", emojis: suggested }, ...EMOJI_GROUPS]
      : EMOJI_GROUPS;
  }, [query, title, columns]);

  const options = useMemo(
    () => groups.flatMap(({ emojis }) => emojis),
    [groups],
  );
  const highlighted = options[active];

  useLayoutEffect(() => {
    if (!movedByKey.current) {
      return;
    }
    movedByKey.current = false;
    if (active < columns) {
      // Brings the first group's label back into view too.
      scrollRef.current?.scrollTo({ top: 0 });
      return;
    }
    document
      .getElementById(`${id}-${active}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active, columns, id]);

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
    if (event.key.startsWith("Arrow") && !hasModifier && highlighted) {
      event.preventDefault();
      movedByKey.current = true;
      setActive(nextIndex(groups, columns, active, event.key));
    }
  };

  let offset = 0;

  return (
    <div
      className={styles.picker}
      style={{ "--emoji-columns": columns } as React.CSSProperties}
    >
      <div className={styles.search}>
        <MagnifyingGlassIcon size={16} aria-hidden="true" />
        <input
          ref={searchRef}
          className={styles.input}
          value={query}
          placeholder="Search emoji"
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
      </div>
      <div
        ref={scrollRef}
        id={`${id}-list`}
        className={styles.scroll}
        role="listbox"
        aria-label="Emoji"
      >
        {groups.map(({ label, emojis }) => {
          const start = offset;
          offset += emojis.length;
          return (
            <div key={label} role="group" aria-label={label}>
              <div className={styles.label} aria-hidden="true">
                {label}
              </div>
              <div className={styles.grid} role="presentation">
                {emojis.map(({ emoji, name }, position) => {
                  const index = start + position;
                  return (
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
                  );
                })}
              </div>
            </div>
          );
        })}
        {options.length === 0 && (
          <p className={styles.empty} role="status">
            No match for “{query.trim()}”
            <span>You can also paste any emoji here.</span>
          </p>
        )}
      </div>
      {highlighted && (
        <div className={styles.preview} aria-hidden="true">
          <span className={styles.previewEmoji}>{highlighted.emoji}</span>
          <span className={styles.previewName}>{highlighted.name}</span>
          <kbd className={styles.key}>↵</kbd>
        </div>
      )}
    </div>
  );
};
