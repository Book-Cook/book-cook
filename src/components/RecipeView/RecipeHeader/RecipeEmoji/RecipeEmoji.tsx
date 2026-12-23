import { useRef, useState } from "react";
import { clsx } from "clsx";

import styles from "./RecipeEmoji.module.css";
import type { RecipeEmojiProps } from "./RecipeEmoji.types";

import { useIdleImport } from "../../../../hooks/useIdleImport";

const loadPopup = () => import("./EmojiPopup").then((m) => m.EmojiPopup);

/** The recipe's emoji, which opens a picker to change it. */
export const RecipeEmoji = ({
  emoji,
  getTitle,
  onEmojiChange,
}: RecipeEmojiProps): React.ReactElement => {
  // The title as it was on opening; null while closed.
  const [openTitle, setOpenTitle] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [Popup, preload] = useIdleImport(loadPopup);
  const isOpen = openTitle !== null;

  const close = (): void => setOpenTitle(null);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={clsx(styles.emoji, styles.button)}
        aria-label="Change emoji"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onPointerEnter={preload}
        onClick={() => {
          preload();
          setOpenTitle(isOpen ? null : getTitle());
        }}
      >
        {emoji}
      </button>
      {isOpen && Popup && (
        <Popup
          anchorRef={buttonRef}
          selected={emoji}
          title={openTitle}
          onClose={close}
          onPick={(next) => {
            onEmojiChange(next);
            close();
          }}
        />
      )}
    </>
  );
};
