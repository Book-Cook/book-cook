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
import { AT_HOME } from "../Groceries/groceryList";
import { useGroceryList } from "../Groceries/useGroceryList";
import { useDueSoon } from "../Pantry/useDueSoon";
import { type PlanDay, titleOf } from "../Plan/planApi";
import { weekStartOf } from "../Plan/planDates";
import { useToday } from "../Plan/useToday";

const SHELF_SIZE = 10;

const NONE: Recipe[] = [];

const Glance = ({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) => (
  <Link href={href} shallow className={styles.fact}>
    <span className={styles.factLabel}>{label}</span>
    <span className={styles.factValue}>{children}</span>
  </Link>
);

/** The next meal, what to buy and what to use up: a line each. */
export const HomeGlance = ({ plan }: { plan?: PlanDay[] }) => {
  const now = useToday();
  const soon = useDueSoon(true);
  const { isLoading, sections } = useGroceryList(weekStartOf(now), true);
  const next = plan?.find(({ date, items }) => date > now && items.length > 0);
  const toBuy = sections
    .filter(({ aisle }) => aisle !== AT_HOME)
    .flatMap(({ rows }) => rows)
    .filter(({ done }) => !done).length;
  return (
    <>
      <Glance href="/plan" label={next ? dayName(next.date, now) : "Next"}>
        {next ? titleOf(next.items[0]) : "Nothing planned"}
      </Glance>
      <Glance href="/groceries" label="Groceries">
        {!isLoading && (toBuy > 0 ? `${toBuy} to buy` : "Nothing to buy")}
      </Glance>
      <Glance href="/pantry" label="Use soon">
        {soon.length > 0
          ? [...new Set(soon.map(({ item }) => item.name))].join(", ")
          : "Nothing"}
      </Glance>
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
