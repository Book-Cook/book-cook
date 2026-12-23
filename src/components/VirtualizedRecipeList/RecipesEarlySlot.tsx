import { clsx } from "clsx";

import styles from "./VirtualizedRecipeList.module.css";
import { EarlySlot } from "../EarlySlot";
import card from "../RecipeCard/RecipeCard.module.css";
import type from "../Typography/Typography.module.css";

const classes = {
  grid: styles.grid,
  cardWrapper: styles.cardWrapper,
  card: clsx(card.card, card.interactive, card.link),
  media: card.media,
  mediaImage: card.mediaImage,
  emoji: card.emoji,
  newBadge: card.newBadge,
  body: card.body,
  title: clsx(type.bodyText, card.title),
  untitled: clsx(type.bodyText, card.title, card.untitled),
  metaRow: card.metaRow,
  metaItem: clsx(type.metaLabel, card.metaItem),
  tags: card.tags,
  tag: card.tag,
  tagMore: card.tagMore,
};

/** Holds the recipe cards drawn before React loads, in place of the spinner. */
export const RecipesEarlySlot = (): React.ReactElement => (
  <EarlySlot classes={classes} />
);
