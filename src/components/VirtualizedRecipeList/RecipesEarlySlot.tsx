import { clsx } from "clsx";

import styles from "./VirtualizedRecipeList.module.css";
import { EarlySlot } from "../EarlySlot";
import card from "../RecipeCard/RecipeCard.module.css";
import type from "../Typography/Typography.module.css";

const classes = {
  grid: styles.grid,
  cardWrapper: styles.cardWrapper,
  card: clsx(card.card, card.interactive),
  media: card.media,
  mediaImage: card.mediaImage,
  emoji: card.emoji,
  newBadge: card.newBadge,
  body: clsx(card.body, card.hasAction),
  title: clsx(type.bodyText, card.title),
  untitled: clsx(type.bodyText, card.title, card.untitled),
  meta: clsx(type.metaLabel, card.meta),
};

/** Holds the recipe cards drawn before React loads, in place of the spinner. */
export const RecipesEarlySlot = (): React.ReactElement => (
  <EarlySlot classes={classes} />
);
