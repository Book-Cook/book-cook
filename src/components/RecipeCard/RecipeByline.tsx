import { GitForkIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";

import styles from "./RecipeCard.module.css";
import { Score } from "../Rating";
import { MetaLabel } from "../Typography";

import type { Recipe } from "../../clientToServer/types";
import { shortCount } from "../../utils/countOf";
import { formatDate } from "../../utils/formatDate";

/** Whose it is, or when it was made; of a shared one, what others made of it. */
export const RecipeByline = ({
  recipe: { creatorName, createdAt, isFork, isPublic, sourceUrl, stars, views },
  shared,
  className,
}: {
  recipe: Recipe;
  shared?: boolean;
  className?: string;
}) => (
  <MetaLabel as="span" className={clsx(styles.meta, className)}>
    <span className={styles.by}>
      {isFork && (
        <GitForkIcon className={styles.fork} aria-label="Adapted by" />
      )}
      {creatorName ?? formatDate(createdAt)}
      {!shared && !creatorName && !sourceUrl && isPublic && " · Published"}
    </span>
    {shared && (
      <span className={styles.facts}>
        {stars && <Score stars={stars} />}
        {views ? (
          <span>{`${shortCount(views)} ${views === 1 ? "view" : "views"}`}</span>
        ) : (
          !stars && <span>New</span>
        )}
      </span>
    )}
  </MetaLabel>
);
