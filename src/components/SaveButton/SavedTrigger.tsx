import { forwardRef } from "react";
import { BookmarkSimpleIcon, CaretDownIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import styles from "./SaveButton.module.css";
import { Button } from "../Button";

type SavedTriggerProps = React.ComponentPropsWithoutRef<"button"> & {
  /** Only the bookmark, for the corner of a photo. */
  isIcon?: boolean;
};

export const SavedTrigger = forwardRef<HTMLButtonElement, SavedTriggerProps>(
  function SavedTrigger({ isIcon, className, ...rest }, ref) {
    return isIcon ? (
      <button
        ref={ref}
        type="button"
        aria-label="Saved"
        title="Saved"
        aria-haspopup="menu"
        className={clsx(styles.icon, styles.saved, className)}
        {...rest}
      >
        <BookmarkSimpleIcon size={18} weight="fill" />
      </button>
    ) : (
      <Button
        ref={ref}
        variant="secondary"
        size="lg"
        shape="pill"
        aria-haspopup="menu"
        className={clsx(styles.button, className)}
        startIcon={
          <BookmarkSimpleIcon
            size={18}
            weight="fill"
            className={styles.saved}
          />
        }
        endIcon={<CaretDownIcon size={12} weight="bold" />}
        {...rest}
      >
        Saved
      </Button>
    );
  },
);
