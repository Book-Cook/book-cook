import { useId, useRef, useState } from "react";
import { XIcon } from "@phosphor-icons/react";

import { collectionName, MAX_COLLECTION_NAME } from "src/utils/collections";
import styles from "./RecipeTags.module.css";
import type { RecipeTagsProps } from "./RecipeTags.types";

import { Tag } from "../../../Tag";

export const RecipeTags = ({
  tags,
  onTagClick,
  editable,
  onTagsChange,
  suggestions = [],
}: RecipeTagsProps) => {
  const listId = useId();
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const addTag = (raw: string) => {
    const tag = collectionName(raw).slice(0, MAX_COLLECTION_NAME);
    if (!tag || tags.includes(tag)) {
      return;
    }
    onTagsChange?.([...tags, tag]);
    setInputValue("");
  };

  const removeTag = (tag: string) => {
    onTagsChange?.(tags.filter((t) => t !== tag));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(inputValue);
    } else if (e.key === "Backspace" && inputValue === "" && tags.length > 0) {
      removeTag(tags[tags.length - 1]);
    }
  };

  if (!editable) {
    return (
      <div className={styles.tagList}>
        {tags.map((tag) => (
          <Tag
            key={tag}
            className={styles.tag}
            onClick={onTagClick ? () => onTagClick(tag) : undefined}
          >
            {tag}
          </Tag>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.tagEditor} onClick={() => inputRef.current?.focus()}>
      {tags.map((tag) => (
        <span key={tag} className={styles.editableTag}>
          {tag}
          <button
            type="button"
            className={styles.removeBtn}
            onClick={(e) => {
              e.stopPropagation();
              removeTag(tag);
            }}
            aria-label={`Remove from ${tag}`}
          >
            <XIcon size={10} weight="bold" />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        className={styles.tagInput}
        value={inputValue}
        onChange={(e) => {
          const { value } = e.target;
          // A pick from the list arrives as one change, not as typing.
          const { inputType } = e.nativeEvent as InputEvent;
          if (
            (!inputType || inputType === "insertReplacementText") &&
            suggestions.includes(value)
          ) {
            addTag(value);
          } else {
            setInputValue(value);
          }
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (inputValue) {
            addTag(inputValue);
          }
        }}
        placeholder={tags.length === 0 ? "Add to a collection…" : ""}
        aria-label="Add to a collection"
        autoComplete="off"
        list={listId}
        size={Math.max(inputValue.length + 1, tags.length === 0 ? 20 : 2)}
      />
      <datalist id={listId}>
        {suggestions
          .filter((name) => !tags.includes(name))
          .map((name) => (
            <option key={name} value={name} />
          ))}
      </datalist>
    </div>
  );
};
