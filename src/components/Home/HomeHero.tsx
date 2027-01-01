import Image from "next/image";
import Link from "next/link";

import { useRecipePhoto } from "src/hooks/useRecipePhoto";
import styles from "./HomeHero.module.css";

/** Something planned for today, shown large. */
export const HomeHero = ({
  label,
  title,
  href,
  imageURL,
  emoji,
  children,
}: {
  label: string;
  title: string;
  /** Opened from anywhere on it. */
  href?: string;
  imageURL?: string;
  /** Stands in for a missing photo. */
  emoji?: string;
  /** What can be done with it. */
  children?: React.ReactNode;
}) => {
  const photo = useRecipePhoto(imageURL);
  return (
    <section
      className={styles.hero}
      data-plain={!photo || undefined}
      data-words={(!photo && !emoji) || undefined}
      aria-label={label}
    >
      {photo && (
        <Image
          key={photo.src}
          {...photo}
          alt=""
          fill
          priority
          sizes="(max-width: 640px) 100vw, 1080px"
          className={styles.image}
        />
      )}
      {!photo && emoji && (
        <span className={styles.emoji} aria-hidden="true">
          {emoji}
        </span>
      )}
      <div className={styles.about}>
        <span className={styles.label}>{label}</span>
        <h2 className={styles.title}>
          {href ? (
            <Link href={href} className={styles.link}>
              {title}
            </Link>
          ) : (
            title
          )}
        </h2>
        {children && <div className={styles.actions}>{children}</div>}
      </div>
    </section>
  );
};
