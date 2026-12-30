import { useContext, useRef, useState } from "react";
import { CheckIcon, PlusIcon, TagIcon } from "@phosphor-icons/react";
import { QueryClientContext } from "@tanstack/react-query";
import { clsx } from "clsx";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";

import { CARD_PHOTO_SIZES, NEW_RECIPE_THRESHOLD_MS } from "./cardLimits";
import { RecipeByline } from "./RecipeByline";
import styles from "./RecipeCard.module.css";
import type { RecipeCardProps } from "./RecipeCard.types";
import { BodyText } from "../Typography";

import { sharedRecipeQueryOptions } from "../../clientToServer/fetch/community";
import { recipeQueryOptions } from "../../clientToServer/fetch/recipeTexts";
import { isOwnImage } from "../../utils/isOwnImage";
import { endRecipeDrag, startRecipeDrag } from "../../utils/recipeDrag";

/** Scrolling moves cards past the pointer; only one it rests on is meant. */
const REST_MS = 80;

const SkeletonContent = () => (
  <>
    <div className={clsx(styles.skeletonBlock, styles.skeletonMedia)} />
    <div className={styles.skeletonBody}>
      <div className={clsx(styles.skeletonBlock, styles.skeletonTitle)} />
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
  onOrganize,
  onAdd,
}: RecipeCardProps) => {
  const router = useRouter();
  // Read from context directly so the card still renders without a provider
  // (stories, isolated tests); prefetching is only an optimisation.
  const queryClient = useContext(QueryClientContext);
  // Keyed by URL so a new photo gets a fresh attempt.
  const [brokenImage, setBrokenImage] = useState<string>();
  const restTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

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

  const hasImage = Boolean(recipe.imageURL) && brokenImage !== recipe.imageURL;
  const isNew =
    !shared &&
    Boolean(recipe.createdAt) &&
    Date.now() - new Date(recipe.createdAt).getTime() < NEW_RECIPE_THRESHOLD_MS;

  const href = `/${shared ? "community" : "recipes"}/${recipe._id}`;

  // Warm the route chunk and the recipe itself on intent, so the click opens
  // a fully rendered recipe instead of a spinner.
  const handlePrefetch = () => {
    router.prefetch?.(href)?.catch(() => {});
    if (shared) {
      void queryClient?.prefetchQuery(sharedRecipeQueryOptions(recipe._id));
      return;
    }
    void queryClient?.prefetchQuery({
      ...recipeQueryOptions(queryClient, recipe._id),
      staleTime: 60 * 1000,
    });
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
            // Dragging it drags the recipe, not the picture.
            draggable={false}
            sizes={CARD_PHOTO_SIZES}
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
      <div
        className={clsx(styles.body, (!shared || onAdd) && styles.hasAction)}
      >
        <BodyText
          as="h3"
          className={clsx(styles.title, !recipe.title && styles.untitled)}
        >
          {recipe.title || "Untitled Recipe"}
        </BodyText>
        {showMeta && <RecipeByline recipe={recipe} />}
      </div>
    </>
  );

  const link = (
    <Link
      href={href}
      prefetch={false}
      onClick={() => onClick?.(recipe)}
      onPointerEnter={() => {
        restTimer.current = setTimeout(handlePrefetch, REST_MS);
      }}
      onPointerLeave={() => clearTimeout(restTimer.current)}
      onFocus={handlePrefetch}
      onDragStart={
        shared ? undefined : (event) => startRecipeDrag(event, recipe)
      }
      onDragEnd={shared ? undefined : endRecipeDrag}
      aria-label={recipe.title || "Untitled Recipe"}
      className={clsx(styles.card, styles.interactive, className)}
    >
      {content}
    </Link>
  );
  const name = recipe.title || "Untitled Recipe";
  if (onAdd) {
    return (
      <div className={styles.withAction}>
        {link}
        {recipe.inLibrary ? (
          <span
            className={clsx(styles.action, styles.done)}
            role="img"
            aria-label="In your recipes"
            title="In your recipes"
          >
            <CheckIcon size={18} />
          </span>
        ) : (
          <button
            type="button"
            className={clsx(styles.action, styles.alwaysShown)}
            aria-label={`Add ${name} to your recipes`}
            title="Add to your recipes"
            onClick={() => onAdd(recipe)}
          >
            <PlusIcon size={18} />
          </button>
        )}
      </div>
    );
  }
  if (!onOrganize) {
    return link;
  }
  return (
    <div className={styles.withAction}>
      {link}
      <button
        type="button"
        className={styles.action}
        aria-label={`Tag ${name}`}
        title="Tags"
        onClick={() => onOrganize(recipe)}
      >
        <TagIcon size={18} />
      </button>
    </div>
  );
};
