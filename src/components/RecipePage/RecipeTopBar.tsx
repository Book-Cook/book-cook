import { DotsThreeIcon, TrashIcon } from "@phosphor-icons/react";
import Link from "next/link";

import styles from "./RecipeTopBar.module.css";
import type { AutosaveStatus } from "./useRecipeAutosave";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../Menu";

type RecipeTopBarProps = {
  title: string;
  emoji: string;
  status: AutosaveStatus;
  onRetry: () => void;
  /** Omitted while the recipe has never been saved, as there is nothing to delete. */
  onDelete?: () => void;
  deleteFailed?: boolean;
};

const SaveStatus = ({
  status,
  onRetry,
}: Pick<RecipeTopBarProps, "status" | "onRetry">) => {
  if (status === "error") {
    return (
      <button type="button" className={styles.retry} onClick={onRetry}>
        Save failed · Retry
      </button>
    );
  }
  return (
    <span className={styles.status} role="status">
      {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
    </span>
  );
};

export const RecipeTopBar = ({
  title,
  emoji,
  status,
  onRetry,
  onDelete,
  deleteFailed,
}: RecipeTopBarProps) => (
  <div className={styles.bar}>
    <nav className={styles.breadcrumb} aria-label="Breadcrumb">
      <Link href="/recipes" className={styles.crumbLink}>
        Recipes
      </Link>
      <span className={styles.separator} aria-hidden="true">
        /
      </span>
      <span className={styles.current} aria-current="page">
        <span aria-hidden="true">{emoji}</span>
        <span className={styles.currentTitle}>{title || "Untitled"}</span>
      </span>
    </nav>
    <div className={styles.actions}>
      {deleteFailed ? (
        <span className={styles.error}>Couldn&apos;t delete</span>
      ) : (
        <SaveStatus status={status} onRetry={onRetry} />
      )}
      {onDelete && (
        <Menu modal={false}>
          <MenuTrigger asChild>
            <button
              type="button"
              className={styles.iconButton}
              aria-label="Recipe options"
            >
              <DotsThreeIcon size={18} weight="bold" />
            </button>
          </MenuTrigger>
          <MenuContent align="end" sideOffset={4}>
            <MenuItem
              destructive
              startIcon={<TrashIcon size={16} />}
              onSelect={onDelete}
            >
              Delete recipe
            </MenuItem>
          </MenuContent>
        </Menu>
      )}
    </div>
  </div>
);
