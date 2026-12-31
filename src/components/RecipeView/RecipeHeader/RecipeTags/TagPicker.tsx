import { useState } from "react";
import { PlusIcon, XIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";

import { useCollections } from "src/clientToServer/fetch/collections";
import { communityTagsQueryOptions } from "src/clientToServer/fetch/community";
import {
  collectionName,
  collectionTitle,
  MAX_TAGS,
} from "src/utils/collections";
import { isTagName, tagCalled } from "src/utils/communityTags";
import styles from "./TagPicker.module.css";

import { useSettled } from "../../../../hooks/useSettled";
import { SearchBox } from "../../../SearchBox";
import { Sheet } from "../../../Sheet/Sheet";
import row from "../../../TagRow/TagRow.module.css";

const OWN_SHOWN = 10;
const SHOWN = 24;

/**
 * The writer's few tags for a recipe. Those in use come first, so that one
 * thing isn't spelled three ways.
 */
export const TagPicker = ({
  tags,
  onTagsChange,
  onClose,
}: {
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  onClose: () => void;
}) => {
  const [text, setText] = useState("");
  const typed = collectionName(text);
  const asked = useSettled(typed);
  const own = (useCollections() ?? []).map(({ name }) => name);
  const { data: popular = [] } = useQuery(communityTagsQueryOptions(""));
  const { data: found = [] } = useQuery({
    ...communityTagsQueryOptions(asked),
    enabled: asked.length > 1,
  });

  const isFull = tags.length >= MAX_TAGS;
  const known = typed
    ? [...own, ...popular, ...found].filter((tag) => tag.includes(typed))
    : [...own.slice(0, OWN_SHOWN), ...popular];
  const options = [...new Set(known)]
    .filter((tag) => !tags.includes(tag))
    .slice(0, SHOWN);
  const meant = tagCalled(typed) ?? typed;
  const isNew =
    isTagName(meant) && !options.includes(meant) && !tags.includes(meant);

  const add = (tag: string): void => {
    if (!isFull && isTagName(tag) && !tags.includes(tag)) {
      onTagsChange([...tags, tag]);
    }
    setText("");
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Tags"
      search={
        <form
          onSubmit={(event) => {
            event.preventDefault();
            add(meant);
          }}
        >
          <SearchBox
            placeholder="Dish, cuisine or ingredient"
            aria-label="Add a tag"
            value={text}
            onChange={(_event, value) => setText(value)}
            enterKeyHint="done"
          />
        </form>
      }
    >
      <div className={styles.picker}>
        <p className={styles.count} role="status">
          {tags.length} of {MAX_TAGS}
          {isFull && " · Remove one to add another"}
        </p>
        <div className={row.group}>
          {tags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={row.tag}
              aria-current
              aria-label={`Remove ${collectionTitle(tag)}`}
              onClick={() => onTagsChange(tags.filter((one) => one !== tag))}
            >
              <span className={row.tagName}>{collectionTitle(tag)}</span>
              <XIcon size={12} weight="bold" aria-hidden />
            </button>
          ))}
        </div>
        <div className={styles.options}>
          {isNew && (
            <button
              type="button"
              className={row.tag}
              disabled={isFull}
              onClick={() => add(meant)}
            >
              <PlusIcon size={12} weight="bold" aria-hidden />
              <span className={row.tagName}>{collectionTitle(meant)}</span>
            </button>
          )}
          {options.map((tag) => (
            <button
              key={tag}
              type="button"
              className={row.tag}
              disabled={isFull}
              onClick={() => add(tag)}
            >
              <span className={row.tagName}>{collectionTitle(tag)}</span>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
};
