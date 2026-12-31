import Link from "next/link";

import type { Recipe } from "src/clientToServer/types";
import styles from "./RecipeShelf.module.css";
import { ShelfRow } from "./ShelfRow";
import { RecipeCard } from "../RecipeCard";

/** One row of recipes, with a way to the rest of its kind. */
export const RecipeShelf = ({
  name,
  recipes,
  moreHref,
  onAdd,
}: {
  name: string;
  recipes: Recipe[];
  moreHref?: string;
  /** Set for recipes from Community, to save them. */
  onAdd?: (recipe: Recipe) => void;
}) => (
  <ShelfRow
    name={name}
    more={
      moreHref && (
        <Link
          href={moreHref}
          shallow
          className={styles.more}
          aria-label={`See all ${name}`}
        >
          See all
        </Link>
      )
    }
  >
    {recipes.map((recipe) => (
      <div key={recipe._id} className={styles.card}>
        <RecipeCard recipe={recipe} shared={Boolean(onAdd)} onAdd={onAdd} />
      </div>
    ))}
  </ShelfRow>
);

export const ShelfSkeleton = () => (
  <div className={styles.shelf} aria-busy="true" aria-label="Loading recipes">
    <div className={styles.header} />
    <div className={styles.row}>
      {[0, 1, 2, 3, 4].map((index) => (
        <div key={index} className={styles.card}>
          <RecipeCard isLoading />
        </div>
      ))}
    </div>
  </div>
);
