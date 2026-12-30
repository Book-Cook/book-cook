import { useRef, useState } from "react";
import { XIcon } from "@phosphor-icons/react";

import {
  collectionName,
  collectionTitle,
  MAX_COLLECTION_NAME,
} from "src/utils/collections";
import styles from "./RecipeTags.module.css";
import type { RecipeTagsProps } from "./RecipeTags.types";

import { useDeferredMenu } from "../../../../hooks/useDeferredMenu";
import { Tag } from "../../../Tag";

const loadInput = () =>
  import("./CollectionInput").then((m) => m.CollectionInput);

export const RecipeTags = ({
  tags,
  onTagClick,
  editable,
  onTagsChange,
  suggestions = [],
}: RecipeTagsProps) => {
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const {
    Menu: CollectionInput,
    menuProps,
    triggerProps,
  } = useDeferredMenu(loadInput);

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

  const inputProps = {
    ref: inputRef,
    className: styles.tagInput,
    onKeyDown: handleKeyDown,
    placeholder: tags.length === 0 ? "Add to a collection…" : "",
    "aria-label": "Add to a collection",
    autoComplete: "off",
    size: Math.max(inputValue.length + 1, tags.length === 0 ? 20 : 2),
  };
  const addTyped = (): void => {
    if (inputValue) {
      addTag(inputValue);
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
            {collectionTitle(tag)}
          </Tag>
        ))}
      </div>
    );
  }

  return (
    <div className={styles.tagEditor} onClick={() => inputRef.current?.focus()}>
      {tags.map((tag) => (
        <span key={tag} className={styles.editableTag}>
          {collectionTitle(tag)}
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
      {CollectionInput ? (
        <CollectionInput
          text={inputValue}
          onTextChange={setInputValue}
          suggestions={suggestions.filter((name) => !tags.includes(name))}
          onAdd={addTag}
          inputProps={{ ...inputProps, onBlur: addTyped }}
          {...menuProps}
        />
      ) : (
        <input
          {...inputProps}
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
          {...triggerProps}
          onBlur={(event) => {
            triggerProps.onBlur?.(event);
            addTyped();
          }}
        />
      )}
    </div>
  );
};
