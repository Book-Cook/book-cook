import { XIcon } from "@phosphor-icons/react";
import { useSession } from "next-auth/react";

import { purchaseTyped } from "src/recipeReader";
import { MAX_ITEM_LENGTH, NO_GROCERIES } from "src/utils/groceryOps";
import { AddItem } from "../Groceries/AddItem";
import styles from "../Groceries/Groceries.module.css";
import { AISLES } from "../Groceries/groceryList";
import { useGroceries } from "../Groceries/useGroceries";
import { fromIsoDate, toIsoDate } from "../Plan/planDates";
import { useToday } from "../Plan/useToday";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";

const DAY_MS = 24 * 60 * 60 * 1000;

const count = (value: number, unit: string): string =>
  `${value} ${unit}${value === 1 ? "" : "s"}`;

/** How long something has been at home: "Today", "5 days", "3 weeks". */
const ageOn = (now: string, at: number): string => {
  const bought = fromIsoDate(toIsoDate(new Date(at)));
  const days = Math.round(
    (fromIsoDate(now).getTime() - bought.getTime()) / DAY_MS,
  );
  if (days < 1) {
    return "Today";
  }
  if (days < 14) {
    return count(days, "day");
  }
  return days < 60
    ? count(Math.floor(days / 7), "week")
    : count(Math.floor(days / 30), "month");
};

/** What is at home. Filled by ticking off groceries. */
export const Pantry = () => {
  const hydrated = useHydrated();
  const signedIn = useSession().status !== "unauthenticated";
  const now = useToday();
  const { data, isPending, isError, fetchStatus, refetch, change } =
    useGroceries(signedIn);
  const { pantry } = data ?? NO_GROCERIES;

  const isLoading =
    !hydrated || (isPending && !isError && fetchStatus !== "paused");
  const items = isLoading
    ? []
    : pantry
        .map((item) => ({ ...item, aisle: purchaseTyped(item.name).aisle }))
        .sort((a, b) => a.name.localeCompare(b.name));
  const sections = AISLES.map((aisle) => ({
    aisle,
    rows: items.filter(
      (item) => (item.aisle === "Tap" ? "Other" : item.aisle) === aisle,
    ),
  })).filter(({ rows }) => rows.length > 0);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <PageTitle>Pantry</PageTitle>
      </header>

      <AddItem
        onAdd={(texts) => {
          if (texts.length > 0) {
            change({
              type: "stock",
              items: texts.map((text) => {
                const { key, name } = purchaseTyped(text);
                return { food: key, name: name.slice(0, MAX_ITEM_LENGTH) };
              }),
            });
          }
        }}
      />

      <div className={styles.sections} aria-busy={isLoading}>
        {sections.map(({ aisle, rows }) => (
          <section key={aisle}>
            <h2 className={styles.aisle}>{aisle}</h2>
            <ul className={styles.rows}>
              {rows.map(({ food, name, at }) => (
                <li key={food} className={styles.item}>
                  <div className={styles.kept}>
                    <span className={styles.name}>{name}</span>
                    <span className={styles.amount}>{ageOn(now, at)}</span>
                  </div>
                  <button
                    type="button"
                    className={styles.remove}
                    title="Used up"
                    aria-label={`Used up ${name}`}
                    onClick={() => change({ type: "use", foods: [food] })}
                  >
                    <XIcon size={16} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {!isLoading && !data && (
        <div className={styles.note} role="status">
          <span>Couldn&apos;t load your pantry.</span>
          <button
            type="button"
            className={styles.retry}
            onClick={() => void refetch()}
          >
            Retry
          </button>
        </div>
      )}
      {!isLoading && data && items.length === 0 && (
        <p className={styles.note}>Groceries you tick off show up here.</p>
      )}
    </div>
  );
};
