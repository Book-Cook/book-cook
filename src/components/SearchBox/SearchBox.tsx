import * as React from "react";
import { MagnifyingGlassIcon, XIcon } from "@phosphor-icons/react";
import cx from "clsx";

import styles from "./SearchBox.module.css";
import type { SearchBoxProps, SearchButtonProps } from "./SearchBox.types";

const ClearButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    className={styles.clear}
    onClick={onClick}
    aria-label="Clear"
  >
    <XIcon size={10} weight="bold" />
  </button>
);

/** The one search field: every place that searches uses this. */
export const SearchBox = React.forwardRef<HTMLInputElement, SearchBoxProps>(
  (
    {
      allowClear = true,
      plain = false,
      className,
      onChange,
      value,
      defaultValue,
      ...rest
    },
    ref,
  ) => {
    const [internalValue, setInternalValue] = React.useState<string>(
      defaultValue?.toString() ?? "",
    );

    const isControlled = value !== undefined;
    const currentValue = isControlled ? (value as string) : internalValue;

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      if (!isControlled) {
        setInternalValue(event.target.value);
      }
      onChange?.(event, event.target.value);
    };

    const handleClear = () => {
      if (!isControlled) {
        setInternalValue("");
      }
      if (ref && typeof ref !== "function") {
        ref.current?.focus();
      }
      onChange?.({} as React.ChangeEvent<HTMLInputElement>, "");
    };

    return (
      <div className={cx(styles.root, plain && styles.plain)}>
        <MagnifyingGlassIcon className={styles.icon} aria-hidden />
        <input
          ref={ref}
          className={cx(styles.field, className)}
          type="search"
          value={currentValue}
          onChange={handleChange}
          {...rest}
        />
        {allowClear && currentValue && <ClearButton onClick={handleClear} />}
      </div>
    );
  },
);

SearchBox.displayName = "SearchBox";

/** Looks like the field, larger, and opens the search it stands for. */
export const SearchButton = ({
  value,
  placeholder,
  label,
  onClick,
  onClear,
}: SearchButtonProps) => (
  <div className={cx(styles.root, styles.large)}>
    <MagnifyingGlassIcon className={styles.icon} aria-hidden />
    <button
      type="button"
      className={styles.field}
      aria-label={value ? `${label}: ${value}` : label}
      aria-haspopup="dialog"
      data-empty={!value || undefined}
      onClick={onClick}
    >
      {value || placeholder}
    </button>
    {value && <ClearButton onClick={onClear} />}
  </div>
);
