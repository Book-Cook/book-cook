import { useEffect, useRef, useState } from "react";
import {
  CaretLeftIcon,
  CookingPotIcon,
  DotsThreeIcon,
  GlobeIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/router";

import type { RecipeOptionsProps } from "./RecipeOptionsMenu";
import styles from "./RecipeTopBar.module.css";
import { ShareButton } from "./ShareButton";
import type { AutosaveStatus } from "./useRecipeAutosave";
import { Button } from "../Button";

import { useDeferredMenu } from "../../hooks/useDeferredMenu";
import { goBack } from "../../utils/appHistory";

const loadMenu = () =>
  import("./RecipeOptionsMenu").then((m) => m.RecipeOptionsMenu);

type RecipeTopBarProps = {
  title: string;
  emoji: string;
  status: AutosaveStatus;
  onRetry: () => void;
  /** Omitted until the recipe is saved, as cook mode keeps progress per recipe. */
  onCook?: () => void;
  /** Omitted for a recipe that is not saved, or not the cook's own. */
  onShare?: () => void;
  /** Omitted for those, and for another site's recipe. */
  onPublish?: () => void;
  onStopLink?: () => void;
  onDuplicate?: () => void;
  /** Omitted until the recipe is saved. */
  onPrint?: () => void;
  /** It is in Community. */
  isPublic: boolean;
  /** Saved from Community: it is taken out of the library, not deleted. */
  isCopy: boolean;
  /** Omitted for a recipe that is not saved, or not the cook's own. */
  onDelete?: () => void;
  deleteFailed?: boolean;
};

const SaveStatus = ({
  status,
  onRetry,
}: Pick<RecipeTopBarProps, "status" | "onRetry">) => {
  if (status === "error") {
    return (
      <Button
        variant="ghost"
        size="sm"
        className={styles.retry}
        onClick={onRetry}
      >
        Save failed · Retry
      </Button>
    );
  }
  return (
    <span className={styles.status} role="status">
      {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
    </span>
  );
};

const RecipeOptions = (props: RecipeOptionsProps): React.ReactElement => {
  const { Menu, menuProps, triggerProps } = useDeferredMenu(loadMenu);
  return Menu ? (
    <Menu {...props} {...menuProps} />
  ) : (
    <button
      type="button"
      className={styles.iconButton}
      aria-label="Recipe options"
      aria-haspopup="menu"
      {...triggerProps}
    >
      <DotsThreeIcon size={18} weight="bold" />
    </button>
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
  onShare,
  onPublish,
  onStopLink,
  onDuplicate,
  onPrint,
  isPublic,
  isCopy,
  onDelete,
  deleteFailed,
}: RecipeTopBarProps) => {
  const { barRef, scrolledAway } = useTitleScrolledAway();
  const router = useRouter();

  return (
    <div ref={barRef} className={styles.bar}>
      <button
        type="button"
        className={styles.back}
        aria-label="Back"
        onClick={() => goBack(router, "/recipes")}
      >
        <CaretLeftIcon size={20} />
      </button>
      <div
        className={styles.pageTitle}
        data-visible={scrolledAway}
        aria-hidden={!scrolledAway}
      >
        <span>{emoji}</span>
        <span className={styles.pageTitleText}>{title || "Untitled"}</span>
      </div>
      <div className={styles.actions}>
        {deleteFailed && status !== "error" ? (
          <span className={styles.error}>
            Couldn&apos;t {isCopy ? "remove" : "delete"}
          </span>
        ) : (
          <SaveStatus status={status} onRetry={onRetry} />
        )}
        {/* The header's Start cooking button stands in until it scrolls away. */}
        {onCook && scrolledAway && (
          <Button
            variant="ghost"
            size="sm"
            startIcon={<CookingPotIcon size={16} />}
            onClick={onCook}
          >
            Cook
          </Button>
        )}
        {onShare && <ShareButton onShare={onShare} />}
        {onPublish && (
          <Button
            variant="ghost"
            size="sm"
            startIcon={isPublic ? <GlobeIcon size={16} /> : undefined}
            onClick={onPublish}
          >
            {isPublic ? "Published" : "Publish"}
          </Button>
        )}
        {onPrint && (
          <RecipeOptions
            isCopy={isCopy}
            onPrint={onPrint}
            onDuplicate={onDuplicate}
            onStopLink={onStopLink}
            onDelete={onDelete}
          />
        )}
      </div>
    </div>
  );
};
