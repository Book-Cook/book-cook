import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import { isOwnImage } from "src/utils/isOwnImage";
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
  const [brokenImage, setBrokenImage] = useState<string>();
  const { imageURL, emoji } = recipe;
  const hasPhoto = Boolean(imageURL) && imageURL !== brokenImage;
  const title = recipe.title || "Untitled Recipe";
  return (
    <section
      className={styles.hero}
      data-plain={!hasPhoto || undefined}
      aria-label={title}
    >
      {imageURL && hasPhoto ? (
        <Image
          key={imageURL}
          src={imageURL}
          alt=""
          fill
          priority
          sizes="(max-width: 640px) 100vw, 1080px"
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
