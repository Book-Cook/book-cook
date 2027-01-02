import { useState } from "react";
import { PencilSimpleIcon, PlusIcon } from "@phosphor-icons/react";
import Link from "next/link";

import { collectionTitle } from "src/utils/collections";
import styles from "./RecipeTags.module.css";
import type { RecipeTagsProps } from "./RecipeTags.types";

import { useIdleImport } from "../../../../hooks/useIdleImport";

const loadPicker = () => import("./TagPicker").then((m) => m.TagPicker);

/** A recipe's tags, each a way to others with it. */
export const RecipeTags = ({
  tags,
  hrefOf = (tag) => `/recipes?${new URLSearchParams({ tag })}`,
  onTagsChange,
}: RecipeTagsProps) => {
  const [Picker, requestPicker] = useIdleImport(loadPicker);
  const [isPicking, setIsPicking] = useState(false);

  return (
    <div className={styles.tagList}>
      {tags.map((tag) => (
        <Link key={tag} href={hrefOf(tag)} className={styles.tag}>
          {collectionTitle(tag)}
        </Link>
      ))}
      {onTagsChange && (
        <button
          type="button"
          className={styles.add}
          aria-label="Edit tags"
          onClick={() => {
            requestPicker();
            setIsPicking(true);
          }}
        >
          {tags.length === 0 ? (
            <>
              <PlusIcon size={12} weight="bold" />
              Add tags
            </>
          ) : (
            <PencilSimpleIcon size={16} />
          )}
        </button>
      )}
      {isPicking && Picker && onTagsChange && (
        <Picker
          tags={tags}
          onTagsChange={onTagsChange}
          onClose={() => setIsPicking(false)}
        />
      )}
    </div>
  );
};
