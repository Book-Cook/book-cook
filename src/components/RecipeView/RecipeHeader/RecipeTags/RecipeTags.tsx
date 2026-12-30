import { useState } from "react";
import { PlusIcon } from "@phosphor-icons/react";
import Link from "next/link";

import { collectionTitle } from "src/utils/collections";
import styles from "./RecipeTags.module.css";
import type { RecipeTagsProps } from "./RecipeTags.types";

import { useIdleImport } from "../../../../hooks/useIdleImport";

const loadPicker = () =>
  import("../../../Collections/CollectionPicker").then(
    (m) => m.CollectionPicker,
  );

/** The collections a recipe is in, each a way there. */
export const RecipeTags = ({ tags, onTagsChange }: RecipeTagsProps) => {
  const [Picker, requestPicker] = useIdleImport(loadPicker);
  const [isPicking, setIsPicking] = useState(false);

  return (
    <div className={styles.tagList}>
      {tags.map((tag) => (
        <Link
          key={tag}
          href={{ pathname: "/recipes", query: { collection: tag } }}
          className={styles.tag}
        >
          {collectionTitle(tag)}
        </Link>
      ))}
      {onTagsChange && (
        <button
          type="button"
          className={styles.add}
          aria-label="Add to collection"
          onClick={() => {
            requestPicker();
            setIsPicking(true);
          }}
        >
          <PlusIcon size={12} weight="bold" />
          {tags.length === 0 ? "Add to collection" : "Add"}
        </button>
      )}
      {isPicking && Picker && (
        <Picker
          tags={tags}
          onClose={(next) => {
            setIsPicking(false);
            if (next) {
              onTagsChange?.(next);
            }
          }}
        />
      )}
    </div>
  );
};
