import { useEffect, useRef, useState } from "react";
import {
  CookingPotIcon,
  DotsThreeIcon,
  TrashIcon,
} from "@phosphor-icons/react";

import styles from "./RecipeTopBar.module.css";
import type { AutosaveStatus } from "./useRecipeAutosave";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../Menu";

type RecipeTopBarProps = {
  title: string;
  emoji: string;
  status: AutosaveStatus;
  onRetry: () => void;
  /** Omitted until the recipe is saved, as cook mode keeps progress per recipe. */
  onCook?: () => void;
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

/**
 * Watches the page title rendered just after the bar, so the bar can show it
 * once it has scrolled out of view, as Notion does.
 */
function useTitleScrolledAway() {
  const barRef = useRef<HTMLDivElement>(null);
  const [scrolledAway, setScrolledAway] = useState(false);

  useEffect(() => {
    const title = barRef.current?.nextElementSibling?.querySelector("h1");
    if (!title || typeof IntersectionObserver === "undefined") {
      return;
    }
    // The bar covers the top of the viewport, so a title tucked under it
    // counts as gone. It sits at the top of the page, so it can only leave
    // upwards.
    const observer = new IntersectionObserver(
      ([entry]) => setScrolledAway(!entry.isIntersecting),
      { rootMargin: "-44px 0px 0px 0px" },
    );
    observer.observe(title);
    return () => observer.disconnect();
  }, []);

  return { barRef, scrolledAway };
}

export const RecipeTopBar = ({
  title,
  emoji,
  status,
  onRetry,
  onCook,
  onDelete,
  deleteFailed,
}: RecipeTopBarProps) => {
  const { barRef, scrolledAway } = useTitleScrolledAway();

  return (
    <div ref={barRef} className={styles.bar}>
      <div
        className={styles.pageTitle}
        data-visible={scrolledAway}
        aria-hidden={!scrolledAway}
      >
        <span>{emoji}</span>
        <span className={styles.pageTitleText}>{title || "Untitled"}</span>
      </div>
      <div className={styles.actions}>
        {deleteFailed ? (
          <span className={styles.error}>Couldn&apos;t delete</span>
        ) : (
          <SaveStatus status={status} onRetry={onRetry} />
        )}
        {/* The header's Start cooking button stands in until it scrolls away. */}
        {onCook && scrolledAway && (
          <button type="button" className={styles.cook} onClick={onCook}>
            <CookingPotIcon size={16} />
            Cook
          </button>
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
};
