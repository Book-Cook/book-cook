import styles from "./Segmented.module.css";

type SegmentedProps<T> = {
  label: string;
  options: readonly { value: T; label: string }[];
  /** Null while it isn't known yet. */
  value: T | null;
  onChange: (value: T) => void;
};

/** One of a few options, all in view. */
export const Segmented = <T extends string | number>({
  label,
  options,
  value,
  onChange,
}: SegmentedProps<T>) => (
  <div className={styles.group} role="group" aria-label={label}>
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        className={styles.option}
        aria-pressed={option.value === value}
        onClick={() => onChange(option.value)}
      >
        {option.label}
      </button>
    ))}
  </div>
);
