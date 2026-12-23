import { Select } from "@base-ui/react/select";
import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import styles from "./Dropdown.module.css";

export type DropdownProps = {
  "aria-label": string;
  options: { value: string; label: string }[];
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
  defaultOpen?: boolean;
  autoFocus?: boolean;
};

/** Picks one of a few options. */
export const Dropdown = ({
  "aria-label": ariaLabel,
  options,
  value,
  onValueChange,
  className,
  defaultOpen,
  autoFocus,
}: DropdownProps) => (
  <Select.Root
    items={options}
    value={value}
    onValueChange={(next) => next !== null && onValueChange(next)}
    defaultOpen={defaultOpen}
  >
    <Select.Trigger
      className={clsx(styles.trigger, styles.sizeMd, className)}
      aria-label={ariaLabel}
      autoFocus={autoFocus}
    >
      <Select.Value className={styles.value} />
      <Select.Icon className={styles.caret}>
        <CaretDownIcon size={16} />
      </Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Positioner
        className={styles.positioner}
        sideOffset={8}
        collisionPadding={8}
        alignItemWithTrigger={false}
      >
        <Select.Popup className={styles.content}>
          {options.map((option) => (
            <Select.Item
              key={option.value}
              value={option.value}
              className={styles.item}
            >
              <Select.ItemText className={styles.itemText}>
                {option.label}
              </Select.ItemText>
              <Select.ItemIndicator className={styles.itemIndicator}>
                <CheckIcon size={14} weight="bold" />
              </Select.ItemIndicator>
            </Select.Item>
          ))}
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
);
