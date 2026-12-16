import styles from "./ScaleControl.module.css";

/** The sizes a recipe can be made at. */
export const SCALES = [0.5, 1, 2, 3];

export const formatScale = (scale: number): string =>
  `${scale === 0.5 ? "½" : scale}×`;

export const ScaleControl = ({
  scale,
  onChange,
}: {
  scale: number;
  onChange: (scale: number) => void;
}) => (
  <div className={styles.group} role="group" aria-label="Recipe size">
    {SCALES.map((value) => (
      <button
        key={value}
        type="button"
        className={styles.option}
        aria-pressed={value === scale}
        onClick={() => onChange(value)}
      >
        {formatScale(value)}
      </button>
    ))}
  </div>
);
