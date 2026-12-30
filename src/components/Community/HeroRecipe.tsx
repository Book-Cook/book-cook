import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import type { CommunityFront } from "src/clientToServer/fetch/community";
import type { Recipe } from "src/clientToServer/types";
import { isOwnImage } from "src/utils/isOwnImage";
import styles from "./HeroRecipe.module.css";
import { AddRecipeButton } from "../AddRecipeButton/AddRecipeButton";
import { RecipeByline } from "../RecipeCard/RecipeByline";

const LABELS = {
  picked: "Featured",
  forYou: "Today, for you",
  today: "Recipe of the day",
};

/** The recipe the front page opens with. */
export const HeroRecipe = ({
  recipe,
  onAdd,
}: {
  recipe: NonNullable<CommunityFront["hero"]>;
  onAdd: (recipe: Recipe) => Promise<unknown>;
}) => {
  const [brokenImage, setBrokenImage] = useState<string>();
  const { _id, title, emoji, imageURL, inLibrary, why } = recipe;
  return (
    <section className={styles.hero} aria-label={title}>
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
          <span className={styles.emoji}>{emoji || "🍲"}</span>
        )}
      </span>
      <div className={styles.about}>
        <span className={styles.label}>{LABELS[why]}</span>
        <h2 className={styles.title}>
          <Link href={`/community/${_id}`} className={styles.link}>
            {title}
          </Link>
        </h2>
        <RecipeByline shared recipe={recipe} className={styles.by} />
        <AddRecipeButton
          inLibrary={inLibrary}
          className={styles.add}
          onAdd={() => onAdd(recipe)}
        />
      </div>
    </section>
  );
};
