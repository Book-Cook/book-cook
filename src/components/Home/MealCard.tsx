import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";

import { isOwnImage } from "src/utils/isOwnImage";
import styles from "./Home.module.css";
import { Button } from "../Button";
import type { PlannedRecipe } from "../Plan/planApi";

export type Meal = {
  key: string;
  recipeId: string;
  recipe: PlannedRecipe;
  scale: number;
  /** Left part-way through. */
  isUnderway: boolean;
};

/** A meal for today, one tap from cooking it. */
export const MealCard = ({ meal }: { meal: Meal }) => {
  const router = useRouter();
  const [brokenImage, setBrokenImage] = useState<string>();
  const { recipeId, recipe, scale, isUnderway } = meal;
  const { imageURL, emoji } = recipe;
  const title = recipe.title || "Untitled Recipe";
  return (
    <article className={styles.meal}>
      <span className={styles.media}>
        {imageURL && imageURL !== brokenImage ? (
          <Image
            src={imageURL}
            alt=""
            fill
            priority
            sizes="(max-width: 640px) 100vw, 860px"
            className={styles.image}
            unoptimized={!isOwnImage(imageURL)}
            referrerPolicy="no-referrer"
            onError={() => setBrokenImage(imageURL)}
          />
        ) : (
          <span className={styles.emoji} aria-hidden="true">
            {(emoji ?? "") || "🍲"}
          </span>
        )}
      </span>
      <div className={styles.about}>
        <h2 className={styles.mealTitle}>
          <Link href={`/recipes/${recipeId}`} className={styles.mealLink}>
            {title}
          </Link>
        </h2>
        <Button
          variant="primary"
          className={styles.cook}
          aria-label={`${isUnderway ? "Continue cooking" : "Start cooking"} ${title}`}
          onClick={() => void router.push(`/recipes/${recipeId}?cook=${scale}`)}
        >
          {isUnderway ? "Continue cooking" : "Start cooking"}
        </Button>
      </div>
    </article>
  );
};
