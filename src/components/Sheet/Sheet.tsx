import { useRef } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { XIcon } from "@phosphor-icons/react";

import styles from "./Sheet.module.css";

export type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  children: React.ReactNode;
  /** Focus goes here on open rather than to the panel itself. */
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
}: SheetProps) => {
  const popupRef = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.overlay} />
        <Dialog.Popup
          className={styles.sheet}
          ref={popupRef}
          initialFocus={initialFocus ?? popupRef}
        >
          <div className={hideHeader ? styles.hiddenHeader : styles.header}>
            <Dialog.Title className={styles.title}>{title}</Dialog.Title>
            <Dialog.Close className={styles.close} aria-label="Close">
              <XIcon size={18} />
            </Dialog.Close>
          </div>
          <div className={styles.body}>{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
