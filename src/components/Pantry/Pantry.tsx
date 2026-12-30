import { useState } from "react";
import { XIcon } from "@phosphor-icons/react";
import { useSession } from "next-auth/react";

import { placeFor, PLACES, purchaseTyped } from "src/recipeReader";
import {
  MAX_ITEM_LENGTH,
  NO_GROCERIES,
  type PantryItem,
} from "src/utils/groceryOps";
import { toast } from "src/utils/toast";
import { AddItem } from "../Groceries/AddItem";
import styles from "../Groceries/Groceries.module.css";
import { useGroceries } from "../Groceries/useGroceries";
import { fromIsoDate, toIsoDate } from "../Plan/planDates";
import { useToday } from "../Plan/useToday";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadSheet = () =>
  import("./PantryItemSheet").then((module) => module.PantryItemSheet);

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
  const { pantry, places } = data ?? NO_GROCERIES;
  const [ItemSheet, requestSheet] = useIdleImport(loadSheet);
  const [openFood, setOpenFood] = useState<string>();

  const isLoading =
    !hydrated || (isPending && !isError && fetchStatus !== "paused");
  const chosen = new Map(places.map(({ food, place }) => [food, place]));
  const items = isLoading
    ? []
    : pantry
        .map((item) => ({
          ...item,
          place: chosen.get(item.food) ?? placeFor(item.name),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
  const sections = PLACES.map((place) => ({
    place,
    rows: items.filter((item) => item.place === place),
  })).filter(({ rows }) => rows.length > 0);
  const opened = items.find(({ food }) => food === openFood);

  const finish = ({ food, name, from, at }: PantryItem) => {
    change({ type: "use", foods: [food] });
    toast.undo(`${name} used up`, () =>
      change({ type: "stock", items: [{ food, name, from, at }] }),
    );
  };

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
        {sections.map(({ place, rows }) => (
          <section key={place}>
            <h2 className={styles.aisle}>{place}</h2>
            <ul className={styles.rows}>
              {rows.map((item) => (
                <li key={item.food} className={styles.item}>
                  <button
                    type="button"
                    className={styles.row}
                    aria-haspopup="dialog"
                    onClick={() => {
                      requestSheet();
                      setOpenFood(item.food);
                    }}
                  >
                    <span className={styles.name}>{item.name}</span>
                    <span className={styles.amount}>{ageOn(now, item.at)}</span>
                  </button>
                  <button
                    type="button"
                    className={styles.remove}
                    title="Used up"
                    aria-label={`Used up ${item.name}`}
                    onClick={() => finish(item)}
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

      {ItemSheet && opened && (
        <ItemSheet
          name={opened.name}
          bought={toIsoDate(new Date(opened.at))}
          today={now}
          place={opened.place}
          onBought={(date) => {
            const { food, name, from } = opened;
            const at = fromIsoDate(date).getTime();
            change({ type: "stock", items: [{ food, name, from, at }] });
          }}
          onPlace={(place) =>
            change({ type: "place", food: opened.food, place })
          }
          onClose={() => setOpenFood(undefined)}
        />
      )}
    </div>
  );
};
