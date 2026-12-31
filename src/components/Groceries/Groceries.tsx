import Link from "next/link";
import { useSession } from "next-auth/react";

import { AddItem } from "./AddItem";
import { FoodTitle } from "./FoodTitle";
import styles from "./Groceries.module.css";
import { GroceryRows } from "./GroceryRows";
import { useGroceryList } from "./useGroceryList";
import type { PlanRecipeItem } from "../Plan/planApi";
import { weekStartOf } from "../Plan/planDates";
import { useToday } from "../Plan/useToday";
import { useWeek, WeekNav } from "../Plan/WeekNav";

const titlesOf = (items: PlanRecipeItem[]): string =>
  [
    ...new Set(
      items.flatMap(({ recipe }) =>
        recipe ? [recipe.title || "Untitled Recipe"] : [],
      ),
    ),
  ].join(", ");

/** What to buy for the week's plan, by aisle. */
export const Groceries = () => {
  const signedIn = useSession().status !== "unauthenticated";
  const thisWeek = weekStartOf(useToday());
  const asked = useWeek();
  const week = asked < thisWeek ? thisWeek : asked;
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
  } = useGroceryList(week, signedIn);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <FoodTitle page="Groceries" />
        <WeekNav week={week} futureOnly />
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

      <div className={styles.sections} aria-busy={isLoading}>
        {sections.map(({ aisle, rows }) => (
          <section key={aisle}>
            <h2 className={styles.aisle}>{aisle}</h2>
            <GroceryRows rows={rows} onToggle={toggle} onRemove={remove} />
          </section>
        ))}
      </div>

      {isPlanEmpty && (
        <p className={styles.note}>
          <span>
            <Link
              className={styles.link}
              href={week === thisWeek ? "/plan" : `/plan?week=${week}`}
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
