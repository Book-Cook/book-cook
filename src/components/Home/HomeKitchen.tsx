import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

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
import { AddItem } from "../Groceries/AddItem";
import { AT_HOME, type GroceryRow } from "../Groceries/groceryList";
import { GroceryRows } from "../Groceries/GroceryRows";
import { useGroceryList } from "../Groceries/useGroceryList";
import { useDueSoon } from "../Pantry/useDueSoon";
import { weekStartOf } from "../Plan/planDates";
import { useToday } from "../Plan/useToday";
import { SectionHeader } from "../SectionHeader/SectionHeader";

const SHELF_SIZE = 10;
const MAX_SOON = 4;
const MAX_TO_BUY = 5;

const NONE: Recipe[] = [];

/** The first few things to buy this week. */
const ToBuy = () => {
  const { isLoading, sections, add, toggle, remove } = useGroceryList(
    weekStartOf(useToday()),
    true,
  );
  // Those ticked here stay, so that a slip can be taken back.
  const [ticked, setTicked] = useState<string[]>([]);
  // Newest first. Shown at the top, where they were typed.
  const [added, setAdded] = useState<string[]>([]);
  const placeOf = ({ typed }: GroceryRow): number => {
    const place = added.findIndex((id) => typed.includes(id));
    return place === -1 ? added.length : place;
  };
  const rows = sections
    .filter(({ aisle }) => aisle !== AT_HOME)
    .flatMap((section) => section.rows)
    .sort((a, b) => placeOf(a) - placeOf(b));
  const left = rows.filter(({ done }) => !done).length;
  return (
    <section>
      <SectionHeader
        name="Groceries"
        moreHref="/groceries"
        more={left > MAX_TO_BUY ? `See all ${left}` : "See all"}
      />
      <AddItem onAdd={(items) => setAdded([...add(items), ...added])} />
      <div className={styles.toBuy} aria-busy={isLoading}>
        <GroceryRows
          rows={rows
            .filter(({ key, done }) => !done || ticked.includes(key))
            .slice(0, MAX_TO_BUY)}
          onToggle={(row) => {
            setTicked([...ticked, row.key]);
            toggle(row);
          }}
          onRemove={remove}
        />
      </div>
    </section>
  );
};

/** What to buy, and what at home to use up. */
export const HomeFood = () => {
  const now = useToday();
  const soon = useDueSoon(true);
  return (
    <>
      <ToBuy />
      {soon.length > 0 && (
        <section>
          <SectionHeader name="Use soon" moreHref="/pantry" more="Pantry" />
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
    </>
  );
};

/** Recipes for what needs using, else the newest; then others' recipes. */
export const HomeShelves = () => {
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
