import { useState } from "react";
import { CheckIcon, PlusIcon } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";

import type { CommunityFront } from "src/clientToServer/fetch/community";
import type { Recipe } from "src/clientToServer/types";
import { isOwnImage } from "src/utils/isOwnImage";
import styles from "./HeroRecipe.module.css";
import { Button } from "../Button";
import { RecipeByline } from "../RecipeCard/RecipeByline";

/** The recipe the front page opens with. */
export const HeroRecipe = ({
  recipe,
  onAdd,
}: {
  recipe: NonNullable<CommunityFront["hero"]>;
  onAdd: (recipe: Recipe) => void;
}) => {
  const [brokenImage, setBrokenImage] = useState<string>();
  const { _id, title, emoji, imageURL, inLibrary, isPicked } = recipe;
  return (
    <section className={styles.hero} aria-label={title}>
      <Link href={`/community/${_id}`} className={styles.link}>
        <span className={styles.media}>
          {imageURL && imageURL !== brokenImage ? (
            <Image
              src={imageURL}
              alt=""
              fill
              priority
              sizes="(max-width: 640px) 100vw, 640px"
              className={styles.image}
              unoptimized={!isOwnImage(imageURL)}
              referrerPolicy="no-referrer"
              onError={() => setBrokenImage(imageURL)}
            />
          ) : (
            <span className={styles.emoji}>{emoji || "🍲"}</span>
          )}
        </span>
        <span className={styles.about}>
          <span className={styles.label}>
            {isPicked ? "Featured" : "Recipe of the day"}
          </span>
          <span className={styles.title}>{title}</span>
          <RecipeByline recipe={recipe} className={styles.by} />
        </span>
      </Link>
      <Button
        variant="secondary"
        className={styles.add}
        disabled={Boolean(inLibrary)}
        startIcon={inLibrary ? <CheckIcon size={16} /> : <PlusIcon size={16} />}
        onClick={() => onAdd(recipe)}
      >
        {inLibrary ? "In your recipes" : "Add to your recipes"}
      </Button>
    </section>
  );
};
