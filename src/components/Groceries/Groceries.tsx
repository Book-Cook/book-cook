import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { AddItem } from "./AddItem";
import { FoodTitle } from "./FoodTitle";
import styles from "./Groceries.module.css";
import { GroceryParts } from "./GroceryParts";
import { useGroceryList } from "./useGroceryList";
import type { PlanRecipeItem } from "../Plan/planApi";
import { isIsoDate } from "../Plan/planDates";
import { useToday } from "../Plan/useToday";
import { WeekNav } from "../Plan/WeekNav";

const titlesOf = (items: PlanRecipeItem[]): string =>
  [
    ...new Set(
      items.flatMap(({ recipe }) =>
        recipe ? [recipe.title || "Untitled Recipe"] : [],
      ),
    ),
  ].join(", ");

/** What to buy for the next seven days of the plan, by aisle. */
export const Groceries = () => {
  const signedIn = useSession().status !== "unauthenticated";
  const now = useToday();
  const { week: asked } = useRouter().query;
  const start = isIsoDate(asked) && asked > now ? asked : now;
  const {
    isLoading,
    sections,
    planFailed,
    isPlanEmpty,
    missing,
    bare,
    add,
    toggle,
    remove,
    retry,
  } = useGroceryList(start, signedIn);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <FoodTitle page="Groceries" />
        <WeekNav week={start} home={now} futureOnly />
      </header>

      <AddItem onAdd={add} />

      {(planFailed || missing.length > 0) && (
        <div className={styles.note} role="status">
          <span>
            {planFailed
              ? "Couldn't load your plan."
              : `Couldn't load ${titlesOf(missing)}.`}
          </span>
          <button type="button" className={styles.retry} onClick={retry}>
            Retry
          </button>
        </div>
      )}
      {bare.length > 0 && (
        <p className={styles.note}>No ingredients in {titlesOf(bare)}.</p>
      )}

      <GroceryParts
        key={start}
        isLoading={isLoading}
        sections={sections}
        onToggle={toggle}
        onRemove={remove}
      />

      {isPlanEmpty && (
        <p className={styles.note}>
          <span>
            <Link
              className={styles.link}
              href={start === now ? "/plan" : `/plan?week=${start}`}
            >
              Plan a meal
            </Link>{" "}
            and its ingredients show up here.
          </span>
        </p>
      )}
    </div>
  );
};
