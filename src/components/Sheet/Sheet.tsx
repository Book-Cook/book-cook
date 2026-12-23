import { XIcon } from "@phosphor-icons/react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

import styles from "./Sheet.module.css";

export type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  children: React.ReactNode;
  /** Focus goes here on open rather than to the first button. */
  initialFocus?: React.RefObject<HTMLElement | null>;
  /** Leaves the title and close button to screen readers. */
  hideHeader?: boolean;
};

/** A panel from the bottom edge on a phone, centred on a wider screen. */
export const Sheet = ({
  open,
  onOpenChange,
  title,
  children,
  initialFocus,
  hideHeader = false,
}: SheetProps) => (
  <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className={styles.overlay} />
      <DialogPrimitive.Content
        className={styles.sheet}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          initialFocus?.current?.focus();
        }}
      >
        <div className={hideHeader ? styles.hiddenHeader : styles.header}>
          <DialogPrimitive.Title className={styles.title}>
            {title}
          </DialogPrimitive.Title>
          <DialogPrimitive.Close className={styles.close} aria-label="Close">
            <XIcon size={18} />
          </DialogPrimitive.Close>
        </div>
        <div className={styles.body}>{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
);
