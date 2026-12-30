import {
  CheckCircleIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { Toaster } from "sonner";

import styles from "./Toast.module.css";

const icons = {
  success: <CheckCircleIcon size={18} weight="fill" />,
  error: <WarningCircleIcon size={18} weight="fill" />,
  close: <XIcon size={14} />,
};

const toastOptions = {
  unstyled: true,
  closeButtonAriaLabel: "Dismiss",
  classNames: {
    toast: styles.toast,
    title: styles.title,
    icon: styles.icon,
    content: styles.content,
    closeButton: styles.closeButton,
    actionButton: styles.action,
    success: styles.success,
    error: styles.error,
  },
};

const mobileOffset = {
  bottom:
    "calc(16px + var(--tab-bar-height, 0px) + var(--action-bar-height, 0px) + env(safe-area-inset-bottom, 0px))",
};

/** Where every toast appears. Show one with `toast` from `src/utils/toast`. */
export const Toast = () => (
  <Toaster
    closeButton
    icons={icons}
    toastOptions={toastOptions}
    mobileOffset={mobileOffset}
    className={styles.toaster}
  />
);
