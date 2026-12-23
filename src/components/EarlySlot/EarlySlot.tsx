import { clsx } from "clsx";

import styles from "./EarlySlot.module.css";

import { EARLY_SLOT_ATTRIBUTE } from "../../utils/earlySlot";

type EarlySlotProps = {
  /** Class names the inline script draws with. */
  classes: Record<string, string>;
  className?: string;
};

/**
 * Filled by the inline script before React loads, which hides the next element
 * (the page's loading state). React never looks inside, and the page drops it
 * once it has the content itself.
 */
export const EarlySlot = ({
  classes,
  className,
}: EarlySlotProps): React.ReactElement => (
  <div
    className={clsx(styles.slot, className)}
    {...{ [EARLY_SLOT_ATTRIBUTE]: JSON.stringify(classes) }}
    suppressHydrationWarning
    // Always empty; it tells React to leave the contents alone.
    // eslint-disable-next-line react/no-danger
    dangerouslySetInnerHTML={{ __html: "" }}
  />
);
