import { WarningCircleIcon } from "@phosphor-icons/react";

import styles from "./FallbackScreens.module.css";
import { Button } from "../Button/Button";

type ErrorScreenProps = {
  title?: string;
  message?: string;
  action?: { label: string; onClick: () => void };
};

export const ErrorScreen = ({
  title = "Something went wrong",
  message = "Please try again.",
  action,
}: ErrorScreenProps) => {
  return (
    <div className={styles.container}>
      <WarningCircleIcon size={48} className={styles.icon} />
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.body}>{message}</p>
      {action && (
        <Button
          variant="secondary"
          className={styles.action}
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      )}
    </div>
  );
};
