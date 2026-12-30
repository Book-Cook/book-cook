import { StarIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import styles from "./RecipeCard.module.css";
import { MetaLabel } from "../Typography";

import type { Recipe } from "../../clientToServer/types";
import { formatDate } from "../../utils/formatDate";

/** Whose it is, or when it was made, and how it is rated. */
export const RecipeByline = ({
  recipe: { creatorName, createdAt, stars },
  className,
}: {
  recipe: Recipe;
  className?: string;
}) => (
  <MetaLabel as="span" className={clsx(styles.meta, className)}>
    <span className={styles.by}>{creatorName ?? formatDate(createdAt)}</span>
    {stars && (
      <span
        className={styles.stars}
        aria-label={`Rated ${stars.average.toFixed(1)} of 5`}
      >
        <StarIcon size={11} weight="fill" aria-hidden />
        {stars.average.toFixed(1)}
      </span>
    )}
  </MetaLabel>
);
