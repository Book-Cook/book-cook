import { BookmarkSimpleIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import Router from "next/router";

import type { Recipe } from "src/clientToServer/types";
import { SAVING } from "src/utils/saving";
import styles from "./SaveButton.module.css";
import { SavedTrigger } from "./SavedTrigger";
import { Button } from "../Button";

import { useDeferredMenu } from "../../hooks/useDeferredMenu";

const loadMenu = () => import("./SavedMenu").then((m) => m.SavedMenu);

type Look = {
  /** Only the bookmark, for the corner of a photo. */
  isIcon?: boolean;
  className?: string;
};

const Saved = ({ copyId, ...look }: Look & { copyId: string }) => {
  const { Menu, menuProps, triggerProps } = useDeferredMenu(loadMenu);
  return Menu ? (
    <Menu copyId={copyId} {...look} {...menuProps} />
  ) : (
    <SavedTrigger {...look} {...triggerProps} />
  );
};

/** Saves a shared recipe to the viewer's own; then manages the saved copy. */
export const SaveButton = ({
  recipe: { _id, title, inLibrary },
  onSave,
  ...look
}: Look & {
  recipe: Pick<Recipe, "_id" | "title" | "inLibrary">;
  onSave: () => void;
}) => {
  const { isIcon, className } = look;
  if (inLibrary === _id) {
    return isIcon ? null : (
      <Button
        variant="secondary"
        size="lg"
        shape="pill"
        className={clsx(styles.button, className)}
        onClick={() => void Router.push(`/recipes/${_id}`)}
      >
        Open your recipe
      </Button>
    );
  }
  // Said at once: the copy is only waited for to manage it.
  if (inLibrary === SAVING) {
    return <SavedTrigger {...look} />;
  }
  if (inLibrary) {
    return <Saved copyId={inLibrary} {...look} />;
  }
  return isIcon ? (
    <button
      type="button"
      className={clsx(styles.icon, className)}
      aria-label={`Save ${title || "Untitled Recipe"}`}
      title="Save"
      onClick={onSave}
    >
      <BookmarkSimpleIcon size={18} />
    </button>
  ) : (
    <Button
      variant="primary"
      size="lg"
      shape="pill"
      className={clsx(styles.button, className)}
      startIcon={<BookmarkSimpleIcon size={18} />}
      onClick={onSave}
    >
      Save
    </Button>
  );
};
