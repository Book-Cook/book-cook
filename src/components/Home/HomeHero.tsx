import Image from "next/image";
import Link from "next/link";

import { useRecipePhoto } from "src/hooks/useRecipePhoto";
import styles from "./HomeHero.module.css";
import type { PlannedRecipe } from "../Plan/planApi";

/** The one thing to cook, shown large. */
export const HomeHero = ({
  recipe,
  label,
  href,
  children,
}: {
  recipe: PlannedRecipe;
  label: string;
  href: string;
  /** What can be done with it. */
  children: React.ReactNode;
}) => {
  const photo = useRecipePhoto(recipe.imageURL);
  const title = recipe.title || "Untitled Recipe";
  return (
    <section
      className={styles.hero}
      data-plain={!photo || undefined}
      aria-label={title}
    >
      {photo ? (
        <Image
          key={photo.src}
          {...photo}
          alt=""
          fill
          priority
          sizes="(max-width: 640px) 100vw, 1080px"
          className={styles.image}
        />
      ) : (
        <span className={styles.emoji} aria-hidden="true">
          {(recipe.emoji ?? "") || "🍲"}
        </span>
      )}
      <div className={styles.about}>
        <span className={styles.label}>{label}</span>
        <h2 className={styles.title}>
          <Link href={href} className={styles.link}>
            {title}
          </Link>
        </h2>
        <div className={styles.actions}>{children}</div>
      </div>
    </section>
  );
};
