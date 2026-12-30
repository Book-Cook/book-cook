import { CheckIcon } from "@phosphor-icons/react";

import styles from "./picker.module.css";

/** A row to tick. */
export const PickerRow = ({
  thumb,
  label,
  isPicked,
  onToggle,
}: {
  thumb?: React.ReactNode;
  label: string;
  isPicked: boolean;
  onToggle: () => void;
}) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={isPicked}
    className={styles.option}
    onClick={onToggle}
  >
    {thumb}
    <span className={styles.title}>{label}</span>
    <span className={styles.check} aria-hidden="true">
      {isPicked && <CheckIcon size={14} weight="bold" />}
    </span>
  </button>
);
