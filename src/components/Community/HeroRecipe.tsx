import Image from "next/image";
import Link from "next/link";

import type { CommunityFront } from "src/clientToServer/fetch/community";
import type { Recipe } from "src/clientToServer/types";
import { useRecipePhoto } from "src/hooks/useRecipePhoto";
import styles from "./HeroRecipe.module.css";
import { RecipeByline } from "../RecipeCard/RecipeByline";
import { SaveButton } from "../SaveButton";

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
  onAdd: (recipe: Recipe) => void;
}) => {
  const { _id, title, emoji, imageURL, why } = recipe;
  const photo = useRecipePhoto(imageURL);
  return (
    <section className={styles.hero} aria-label={title}>
      <span className={styles.media}>
        {photo ? (
          <Image
            {...photo}
            alt=""
            fill
            priority
            sizes="(max-width: 640px) 100vw, 860px"
            className={styles.image}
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
        <SaveButton
          recipe={recipe}
          className={styles.add}
          onSave={() => onAdd(recipe)}
        />
      </div>
    </section>
  );
};
