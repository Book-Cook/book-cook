import Image from "next/image";

import styles from "./Plan.module.css";
import type { PlannedRecipe } from "./planApi";

import { useRecipePhoto } from "../../hooks/useRecipePhoto";

/** A meal's photo; its emoji only when there is no photo or it fails. */
export const PlanThumb = ({
  recipe,
  size = 40,
}: {
  recipe?: PlannedRecipe | null;
  size?: 40 | 64;
}) => {
  const photo = useRecipePhoto(recipe?.imageURL);
  const emoji = (recipe?.emoji ?? "") || "🍲";
  if (photo) {
    return (
      <span className={styles.thumb} data-size={size}>
        <Image
          {...photo}
          alt=""
          width={size}
          height={size}
          draggable={false}
          // A moved entry is drawn afresh; without this its photo blinks.
          decoding="sync"
          className={styles.thumbImage}
        />
      </span>
    );
  }
  return (
    <span className={styles.thumb} data-size={size} aria-hidden="true">
      {emoji}
    </span>
  );
};
