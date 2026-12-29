import {
  memo,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import styles from "./EmojiPicker.module.css";
import { type EmojiOption, FOOD_EMOJIS } from "./foodEmojis";
import { searchEmojis, suggestEmojis } from "./searchEmojis";

import { isSameEmoji } from "../../../../utils/recipeEmoji";

const loadOthers = () => import("./allEmojis").then((m) => m.OTHER_EMOJIS);
let others: EmojiOption[] = [];

/** Drawn at once; enough to fill the picker at its tallest. */
const ROWS_IN_VIEW = 12;
/** Rows ready above and below; scrolling draws more in steps of this. */
const ROWS_SPARE = 4;
/** Left under a row the arrow keys scroll to. */
const GAP = 8;

export type EmojiPickerProps = {
  selected: string;
  /** The recipe's title; emojis that suit it come first. */
  title: string;
  columns: number;
  /** In pixels. Fixed, so rows out of view need not be drawn. */
  rowHeight: number;
  onPick: (emoji: string) => void;
  searchRef?: React.RefObject<HTMLInputElement | null>;
};

const Option = memo(function Option({
  id,
  item,
  index,
  count,
  isActive,
  isSelected,
  onPoint,
  onPick,
}: {
  id: string;
  item: EmojiOption;
  index: number;
  count: number;
  isActive: boolean;
  isSelected: boolean;
  onPoint: (index: number) => void;
  onPick: (emoji: string) => void;
}) {
  return (
    <button
      id={id}
      type="button"
      role="option"
      tabIndex={-1}
      className={styles.option}
      aria-label={item.name}
      aria-selected={isSelected}
      aria-setsize={count}
      aria-posinset={index + 1}
      data-active={isActive || undefined}
      onPointerMove={() => onPoint(index)}
      // Keeps focus, and a phone's keyboard, where it was.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onPick(item.emoji)}
    >
      {item.emoji}
    </button>
  );
});

/**
 * Every emoji, food first, and searchable. Focus stays in the search field while the arrow keys
 * move through the grid, so typing and choosing never need the mouse.
 */
export const EmojiPicker = ({
  selected,
  title,
  columns,
  rowHeight,
  onPick,
  searchRef,
}: EmojiPickerProps): React.ReactElement => {
  const id = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  // The pointer also moves the highlight, but must never scroll the grid.
  const movedByKey = useRef(false);
  const [firstRow, setFirstRow] = useState(0);
  const [rest, setRest] = useState(others);
  const latestOnPick = useRef(onPick);
  latestOnPick.current = onPick;
  const [pick] = useState(() => (emoji: string) => latestOnPick.current(emoji));

  // Food shows at once; the others join below it a moment later.
  useEffect(() => {
    let isOpen = true;
    if (others.length === 0) {
      loadOthers()
        .then((loaded) => {
          others = loaded;
          if (isOpen) {
            setRest(loaded);
          }
        })
        // Offline before it was ever loaded: food is still there.
        .catch(() => undefined);
    }
    return () => {
      isOpen = false;
    };
  }, []);

  const options = useMemo((): EmojiOption[] => {
    if (query.trim()) {
      return searchEmojis(query, [...FOOD_EMOJIS, ...rest]);
    }
    const suggested = suggestEmojis(title, columns);
    return [
      ...suggested,
      ...FOOD_EMOJIS.filter((item) => !suggested.includes(item)),
      ...rest,
    ];
  }, [query, title, columns, rest]);
  const rows = Math.ceil(options.length / columns);
  const endRow = Math.min(rows, firstRow + ROWS_IN_VIEW + ROWS_SPARE * 3);
  const highlighted = options[active];

  useLayoutEffect(() => {
    if (!movedByKey.current) {
      return;
    }
    movedByKey.current = false;
    const grid = scrollRef.current;
    if (!grid) {
      return;
    }
    const top = Math.floor(active / columns) * rowHeight;
    const lowest = top + rowHeight + GAP - grid.clientHeight;
    grid.scrollTop = Math.max(lowest, Math.min(top, grid.scrollTop));
  }, [active, columns, rowHeight]);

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
      style={
        {
          "--emoji-columns": columns,
          "--emoji-row": `${rowHeight}px`,
        } as React.CSSProperties
      }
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
          setFirstRow(0);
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
        onScroll={(event) => {
          const row = Math.floor(event.currentTarget.scrollTop / rowHeight);
          const step = Math.floor(row / ROWS_SPARE) - 1;
          setFirstRow(Math.max(0, step * ROWS_SPARE));
        }}
      >
        <div
          role="presentation"
          className={styles.spacer}
          style={{ height: firstRow * rowHeight }}
        />
        {options
          .slice(firstRow * columns, endRow * columns)
          .map((item, offset) => {
            const index = firstRow * columns + offset;
            return (
              <Option
                key={item.emoji}
                id={`${id}-${index}`}
                item={item}
                index={index}
                count={options.length}
                isActive={index === active}
                isSelected={isSameEmoji(item.emoji, selected)}
                onPoint={setActive}
                onPick={pick}
              />
            );
          })}
        <div
          role="presentation"
          className={styles.spacer}
          style={{ height: Math.max(0, rows - endRow) * rowHeight }}
        />
        {options.length === 0 && (
          <p className={styles.empty} role="status">
            No matches
          </p>
        )}
      </div>
    </div>
  );
};
