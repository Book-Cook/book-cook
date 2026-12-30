import { useContext, useState } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { clsx } from "clsx";
import Image from "next/image";
import { useRouter } from "next/router";

import { MAX_VISIBLE_TAGS, NEW_RECIPE_THRESHOLD_MS } from "./cardLimits";
import styles from "./RecipeCard.module.css";
import type { RecipeCardProps } from "./RecipeCard.types";
import { BodyText, MetaLabel } from "../Typography";

import { sharedRecipeQueryOptions } from "../../clientToServer/fetch/community";
import { recipeQueryOptions } from "../../clientToServer/fetch/recipeTexts";
import { formatDate } from "../../utils/formatDate";
import { isOwnImage } from "../../utils/isOwnImage";

const SkeletonContent = () => (
  <>
    <div className={clsx(styles.skeletonBlock, styles.skeletonMedia)} />
    <div className={styles.skeletonBody}>
      <div className={clsx(styles.skeletonBlock, styles.skeletonTitle)} />
      <div className={clsx(styles.skeletonBlock, styles.skeletonTitleSecond)} />
      <div className={clsx(styles.skeletonBlock, styles.skeletonCreator)} />
      <div className={clsx(styles.skeletonBlock, styles.skeletonMeta)} />
    </div>
  </>
);

export const RecipeCard = ({
  recipe,
  onClick,
  className,
  showMeta = true,
  isLoading = false,
  priority = false,
  shared = false,
}: RecipeCardProps) => {
  const router = useRouter();
  // Read from context directly so the card still renders without a provider
  // (stories, isolated tests); prefetching is only an optimisation.
  const queryClient = useContext(QueryClientContext);
  // Keyed by URL so a new photo gets a fresh attempt.
  const [brokenImage, setBrokenImage] = useState<string>();

  if (isLoading) {
    return (
      <article
        className={clsx(styles.card, className)}
        aria-label="Loading recipe"
        aria-busy="true"
      >
        <SkeletonContent />
      </article>
    );
  }

  if (!recipe) {
    return null;
  }

  const creatorName = recipe.creatorName;
  const allTags = recipe.tags ?? [];
  const visibleTags = allTags.slice(0, MAX_VISIBLE_TAGS);
  const hiddenTagCount = allTags.length - visibleTags.length;
  const hasImage = Boolean(recipe.imageURL) && brokenImage !== recipe.imageURL;
  const isNew =
    Boolean(recipe.createdAt) &&
    Date.now() - new Date(recipe.createdAt).getTime() < NEW_RECIPE_THRESHOLD_MS;

  const href = recipe._id
    ? `/${shared ? "community" : "recipes"}/${recipe._id}`
    : undefined;

  const handleClick = () => {
    onClick?.(recipe);
    if (href) {
      void router.push(href);
    }
  };

  // Warm the route chunk and the recipe itself on intent, so the click opens
  // a fully rendered recipe instead of a spinner.
  const handlePrefetch = () => {
    if (href) {
      router.prefetch?.(href)?.catch(() => {});
      if (shared) {
        void queryClient?.prefetchQuery(sharedRecipeQueryOptions(recipe._id));
        return;
      }
      void queryClient?.prefetchQuery({
        ...recipeQueryOptions(queryClient, recipe._id),
        staleTime: 60 * 1000,
      });
    }
  };

  const content = (
    <>
      <div
        className={styles.media}
        role={!hasImage ? "img" : undefined}
        aria-label={!hasImage ? `${recipe.title} placeholder emoji` : undefined}
      >
        {hasImage ? (
          <Image
            src={recipe.imageURL}
            alt={recipe.title}
            fill
            sizes="(max-width: 720px) 50vw, 240px"
            className={styles.mediaImage}
            priority={priority}
            unoptimized={!isOwnImage(recipe.imageURL)}
            referrerPolicy="no-referrer"
            onError={() => setBrokenImage(recipe.imageURL)}
          />
        ) : (
          <span className={styles.emoji} aria-hidden="true">
            {recipe.emoji.length > 0 ? recipe.emoji : "🍲"}
          </span>
        )}
        {isNew && <span className={styles.newBadge}>NEW</span>}
      </div>
      <div className={styles.body}>
        <BodyText
          as="h3"
          className={clsx(styles.title, !recipe.title && styles.untitled)}
        >
          {recipe.title || "Untitled Recipe"}
        </BodyText>
        {showMeta && creatorName ? (
          <MetaLabel as="span" className={styles.creator}>
            By {creatorName}
          </MetaLabel>
        ) : (
          showMeta && (
            <div className={styles.metaRow}>
              <MetaLabel as="span" className={styles.metaItem}>
                {formatDate(recipe.createdAt)}
              </MetaLabel>
            </div>
          )
        )}
        {showMeta && !shared && (
          <div className={styles.tags}>
            {visibleTags.map((tag) => (
              <span key={tag} className={styles.tag}>
                {tag}
              </span>
            ))}
            {hiddenTagCount > 0 && (
              <span className={styles.tagMore}>+{hiddenTagCount} more</span>
            )}
          </div>
        )}
      </div>
    </>
  );

  return (
    <button
      type="button"
      onClick={handleClick}
      onPointerEnter={handlePrefetch}
      onFocus={handlePrefetch}
      aria-label={recipe.title || "Untitled Recipe"}
      className={clsx(styles.card, styles.interactive, className)}
    >
      {content}
    </button>
  );
};
