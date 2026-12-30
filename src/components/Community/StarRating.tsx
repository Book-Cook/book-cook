import { StarIcon } from "@phosphor-icons/react";

import styles from "./StarRating.module.css";

/** One to five; choosing the same again takes it back. */
export const StarRating = ({
  value = 0,
  onChange,
}: {
  value?: number;
  onChange: (stars: number) => void;
}) => (
  <div className={styles.rating} role="group" aria-labelledby="your-rating">
    <h2 id="your-rating" className={styles.label}>
      {value ? "Your rating" : "Made it? Rate it"}
    </h2>
    <div className={styles.stars}>
      {[1, 2, 3, 4, 5].map((stars) => (
        <button
          key={stars}
          type="button"
          className={styles.star}
          aria-label={`${stars} ${stars === 1 ? "star" : "stars"}`}
          aria-pressed={stars === value}
          data-filled={stars <= value || undefined}
          onClick={() => onChange(stars === value ? 0 : stars)}
        >
          <StarIcon size={26} weight={stars <= value ? "fill" : "regular"} />
        </button>
      ))}
    </div>
  </div>
);
