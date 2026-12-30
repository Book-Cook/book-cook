import { useEffect, useRef, useState } from "react";

import { recipeGridStyle } from "./gridLayout";
import styles from "./VirtualizedRecipeList.module.css";
import { RecipeCard } from "../RecipeCard";

import type { Recipe } from "../../clientToServer/types";

/** Fills whole rows at 2 to 6 across, so the parts join up unseen. */
const PART_LENGTH = 60;
/** Drawn this far ahead of being scrolled to. */
const AHEAD = "1500px 0px";

const Part = ({
  recipes,
  isFirst,
  onAdd,
}: {
  recipes: Recipe[];
  isFirst: boolean;
  onAdd?: (recipe: Recipe) => void;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  /** How tall it was when it was last on the page; absent while it is. */
  const [height, setHeight] = useState<number>();

  useEffect(() => {
    const part = ref.current;
    if (!part) {
      return;
    }
    const observer = new IntersectionObserver(
      ([{ isIntersecting, boundingClientRect }]) =>
        setHeight(isIntersecting ? undefined : boundingClientRect.height),
      // The page scrolls in a panel, which margins only reach when it is named.
      { root: part.closest("main"), rootMargin: AHEAD },
    );
    observer.observe(part);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={height === undefined ? styles.grid : undefined}
      style={height === undefined ? recipeGridStyle : { height }}
    >
      {height === undefined &&
        recipes.map((recipe, index) => (
          <div key={recipe._id} className={styles.cardWrapper}>
            <RecipeCard
              recipe={recipe}
              priority={isFirst && index < 4}
              shared
              onAdd={onAdd}
            />
          </div>
        ))}
    </div>
  );
};

/** For a list of any length: only what is near the screen is on the page. */
export const LongGrid = ({
  recipes,
  onAdd,
}: {
  recipes: Recipe[];
  onAdd?: (recipe: Recipe) => void;
}) => (
  <div className={styles.long}>
    {Array.from(
      { length: Math.ceil(recipes.length / PART_LENGTH) },
      (_, index) => (
        <Part
          // Parts are places in the list; what is in them may change.
          key={index}
          isFirst={index === 0}
          recipes={recipes.slice(
            index * PART_LENGTH,
            (index + 1) * PART_LENGTH,
          )}
          onAdd={onAdd}
        />
      ),
    )}
  </div>
);
