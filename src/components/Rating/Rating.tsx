import { StarIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import type { Recipe } from "src/clientToServer/types";
import { countOf, shortCount } from "src/utils/countOf";
import styles from "./Rating.module.css";

const FIVE = [1, 2, 3, 4, 5];

/** Rated so highly, by enough cooks, that it is worth pointing out. */
const isLoved = ({ average, count }: NonNullable<Recipe["stars"]>): boolean =>
  average >= 4.5 && count >= 5;

/** "★ 4.8", in colour when it is exceptional. */
export const Score = ({
  stars,
  showCount,
  className,
}: {
  stars: NonNullable<Recipe["stars"]>;
  showCount?: boolean;
  className?: string;
}) => (
  <span
    className={clsx(styles.score, className)}
    data-loved={isLoved(stars) || undefined}
    role="img"
    aria-label={`Rated ${stars.average.toFixed(1)} out of 5 by ${countOf(stars.count, "cook")}`}
  >
    <StarIcon weight="fill" className={styles.mark} />
    {stars.average.toFixed(1)}
    {showCount && (
      <span className={styles.count}>({shortCount(stars.count)})</span>
    )}
  </span>
);

/** Five stars, filled to the nearest half. */
export const Stars = ({ value, size }: { value: number; size: number }) => (
  <span
    className={styles.stars}
    role="img"
    aria-label={`${Number(value.toFixed(1))} out of 5 stars`}
  >
    {FIVE.map((star) => (
      <StarIcon key={star} size={size} weight="fill" />
    ))}
    <span
      className={styles.filled}
      style={{ width: `${Math.round(value * 2) * 10}%` }}
    >
      {FIVE.map((star) => (
        <StarIcon key={star} size={size} weight="fill" />
      ))}
    </span>
  </span>
);

/** One to five; choosing the same again takes it back. */
export const StarPicker = ({
  value = 0,
  label,
  onChange,
}: {
  value?: number;
  label: string;
  onChange: (stars: number) => void;
}) => (
  <div className={styles.picker} role="group" aria-label={label}>
    {FIVE.map((stars) => (
      <button
        key={stars}
        type="button"
        className={styles.star}
        aria-label={countOf(stars, "star")}
        aria-pressed={stars === value}
        data-filled={stars <= value || undefined}
        onClick={() => onChange(stars === value ? 0 : stars)}
      >
        <StarIcon size={32} weight="fill" />
      </button>
    ))}
  </div>
);
