import type { ReactNode } from "react";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { XIcon } from "@phosphor-icons/react";

import styles from "./Dialog.module.css";
import type { DialogContentProps, DialogProps } from "./Dialog.types";

export const Dialog = ({ open, onOpenChange, children }: DialogProps) => (
  <BaseDialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
    {children}
  </BaseDialog.Root>
);

export const DialogContent = ({
  withCloseButton = true,
  children,
  ...props
}: DialogContentProps) => (
  <BaseDialog.Portal>
    <BaseDialog.Backdrop className={styles.overlay} />
    <BaseDialog.Popup
      className={styles.content}
      data-close-button={withCloseButton ? "" : undefined}
      {...props}
    >
      {children}
      {withCloseButton && (
        <BaseDialog.Close
          aria-label="Close dialog"
          className={styles.closeButton}
        >
          <XIcon size={16} aria-hidden="true" />
        </BaseDialog.Close>
      )}
    </BaseDialog.Popup>
  </BaseDialog.Portal>
);

type PartProps = { children: ReactNode };

export const DialogTitle = ({ children }: PartProps) => (
  <BaseDialog.Title className={styles.title}>{children}</BaseDialog.Title>
);

export const DialogDescription = ({ children }: PartProps) => (
  <BaseDialog.Description className={styles.description}>
    {children}
  </BaseDialog.Description>
);

export const DialogHeader = ({ children }: PartProps) => (
  <div className={styles.header}>{children}</div>
);

export const DialogBody = ({ children }: PartProps) => (
  <div className={styles.body}>{children}</div>
);

export const DialogFooter = ({ children }: PartProps) => (
  <div className={styles.footer}>{children}</div>
);
