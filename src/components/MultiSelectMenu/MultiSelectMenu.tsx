import { useId, useState } from "react";
import { TagIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import styles from "./MultiSelectMenu.module.css";
import type { MultiSelectMenuProps } from "./MultiSelectMenu.types";
import { Tag } from "../Tag";

const MAX_VISIBLE = 2;

export const MultiSelectMenu = ({
  options,
  value,
  onChange,
  label,
  emptyMessage = "No options available",
  className,
}: MultiSelectMenuProps): React.ReactElement => {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlighted, setHighlighted] = useState(0);

  const filtered = options.filter(
    (opt) =>
      !value.includes(opt) && opt.toLowerCase().includes(search.toLowerCase()),
  );
  // The list can shrink under the highlight, e.g. when tags reload.
  const active = Math.min(highlighted, filtered.length - 1);
  const optionId = (index: number): string => `${id}-${index}`;

  const updateSearch = (next: string): void => {
    setSearch(next);
    setHighlighted(0);
    setOpen(true);
  };

  const handleAdd = (option: string): void => {
    onChange([...value, option]);
    updateSearch("");
  };

  const handleRemove = (option: string): void => {
    onChange(value.filter((v) => v !== option));
  };

  const handleKeyDown = (event: React.KeyboardEvent): void => {
    // Enter and the arrows belong to the IME while it is composing.
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const next = Math.max(
        0,
        Math.min(
          active + (event.key === "ArrowDown" ? 1 : -1),
          filtered.length - 1,
        ),
      );
      setHighlighted(next);
      document
        .getElementById(optionId(next))
        ?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && open && filtered[active]) {
      event.preventDefault();
      handleAdd(filtered[active]);
    } else if (event.key === "Escape" && open) {
      setOpen(false);
    }
  };

  const visibleTags = value.slice(0, MAX_VISIBLE);
  const overflowCount = value.length - MAX_VISIBLE;

  return (
    <div className={clsx(styles.wrapper, className)}>
      <div
        className={styles.inputControl}
        onMouseDown={(e) => {
          const input = e.currentTarget.querySelector("input");
          if (e.target !== input) {
            e.preventDefault();
            input?.focus();
          }
        }}
      >
        <TagIcon size={16} className={styles.inputIcon} aria-hidden="true" />
        {visibleTags.map((tag) => (
          <Tag key={tag} onClick={() => handleRemove(tag)}>
            {tag}
          </Tag>
        ))}
        {overflowCount > 0 && (
          <span className={styles.overflow}>+{overflowCount}</span>
        )}
        <input
          type="text"
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-activedescendant={
            open && active >= 0 ? optionId(active) : undefined
          }
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className={styles.input}
          value={search}
          placeholder={value.length === 0 ? "Filter by tags" : ""}
          onChange={(e) => updateSearch(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => setOpen(false)}
        />
      </div>
      {open && (
        <div
          id={id}
          role="listbox"
          aria-label={label}
          className={styles.dropdown}
          // Keep focus in the input so choosing a tag or dragging the
          // scrollbar does not blur it and close the menu.
          onMouseDown={(e) => e.preventDefault()}
        >
          {filtered.length === 0 ? (
            <div role="presentation" className={styles.empty}>
              {search ? "No matching tags" : emptyMessage}
            </div>
          ) : (
            filtered.map((option, index) => (
              <div
                key={option}
                id={optionId(index)}
                role="option"
                tabIndex={-1}
                aria-selected={index === active}
                data-highlighted={index === active || undefined}
                className={styles.item}
                onPointerMove={() => setHighlighted(index)}
                onClick={() => handleAdd(option)}
              >
                {option}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
