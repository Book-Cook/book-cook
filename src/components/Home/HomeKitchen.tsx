import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import {
  communityFrontQueryOptions,
  useAddShared,
} from "src/clientToServer/fetch/community";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import type { Recipe } from "src/clientToServer/types";
import { dayName } from "./dayName";
import styles from "./Home.module.css";
import { useRecipesUsing } from "./useRecipesUsing";
import { RecipeShelf, ShelfSkeleton } from "../Community/RecipeShelf";
import { useDueSoon } from "../Pantry/useDueSoon";
import { useToday } from "../Plan/useToday";

const SHELF_SIZE = 10;
const MAX_SOON = 4;

const NONE: Recipe[] = [];

/** What to use up and recipes for it, else the newest; then others' recipes. */
export const HomeKitchen = () => {
  const now = useToday();
  const soon = useDueSoon(true);
  const { data: recipes = NONE } = useQuery({
    ...recipeTextsQueryOptions,
    enabled: false,
  });
  const { data: front, isLoading } = useQuery(communityFrontQueryOptions);
  const add = useAddShared();
  const popular =
    front?.shelves.find(({ name }) => name === "trending") ??
    front?.shelves.at(0);
  const using = useRecipesUsing(
    recipes,
    soon.map(({ item }) => item.food),
  );
  const newest = [...recipes]
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, SHELF_SIZE);

  return (
    <>
      {soon.length > 0 && (
        <section>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Use soon</h2>
            <Link href="/pantry" className={styles.more}>
              Pantry
            </Link>
          </div>
          <ul className={styles.foods}>
            {soon.slice(0, MAX_SOON).map(({ item, useBy = now }) => (
              <li key={item.food} className={styles.food}>
                <span className={styles.foodName}>{item.name}</span>
                <span
                  className={styles.when}
                  data-due={useBy === now || undefined}
                >
                  {dayName(useBy, now)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!using && <ShelfSkeleton />}
      {using && using.length > 0 && (
        <RecipeShelf
          name="Recipes to use it up"
          recipes={using.slice(0, SHELF_SIZE)}
        />
      )}
      {using?.length === 0 && newest.length > 0 && (
        <RecipeShelf
          name="Recently added"
          recipes={newest}
          moreHref="/recipes"
        />
      )}
      {isLoading && <ShelfSkeleton />}
      {popular && (
        <RecipeShelf
          name="Popular in Community"
          recipes={popular.recipes.slice(0, SHELF_SIZE)}
          moreHref="/community"
          onAdd={({ _id }) => void add(_id)}
        />
      )}
    </>
  );
};
