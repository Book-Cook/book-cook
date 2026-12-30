import { useState } from "react";
import { XIcon } from "@phosphor-icons/react";
import { useSession } from "next-auth/react";

import {
  daysKept,
  isByProduct,
  placeFor,
  type Place,
  PLACES,
  purchaseTyped,
} from "src/recipeReader";
import {
  MAX_ITEM_LENGTH,
  NO_GROCERIES,
  type PantryItem,
} from "src/utils/groceryOps";
import { toast } from "src/utils/toast";
import { AddItem } from "../Groceries/AddItem";
import styles from "../Groceries/Groceries.module.css";
import { useGroceries } from "../Groceries/useGroceries";
import { addDays, fromIsoDate, toIsoDate } from "../Plan/planDates";
import { useToday } from "../Plan/useToday";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadSheet = () =>
  import("./PantryItemSheet").then((module) => module.PantryItemSheet);

const DAY_MS = 24 * 60 * 60 * 1000;

const count = (value: number, unit: string): string =>
  `${value} ${unit}${value === 1 ? "" : "s"}`;

const daysBetween = (from: string, to: string): number =>
  Math.round(
    (fromIsoDate(to).getTime() - fromIsoDate(from).getTime()) / DAY_MS,
  );

const dayOf = (at: number): string => toIsoDate(new Date(at));

const datePlus = (date: string, days?: number): string | undefined =>
  days === undefined ? undefined : addDays(date, days);

/** "5 days", "3 weeks", "2 months". */
const span = (days: number): string => {
  if (days < 14) {
    return count(days, "day");
  }
  return days < 60
    ? count(Math.floor(days / 7), "week")
    : count(Math.floor(days / 30), "month");
};

const addedText = (days: number): string =>
  days < 1 ? "Added today" : `Added ${span(days)} ago`;

const leftText = (days: number): string => {
  if (days === 0) {
    return "Last day";
  }
  return days > 0 ? `${span(days)} left` : `${span(-days)} past`;
};

/** The date on the pack, or else about how long the food keeps. */
const lastDayOf = (
  { name, at, useBy }: PantryItem,
  place: Place,
): string | undefined => useBy ?? datePlus(dayOf(at), daysKept(name, place));

const Freshness = ({
  now,
  at,
  useBy,
}: {
  now: string;
  at: number;
  useBy?: string;
}) => {
  const left = useBy === undefined ? undefined : daysBetween(now, useBy);
  return (
    <span
      className={styles.amount}
      data-due={left !== undefined && left <= 0 ? "" : undefined}
    >
      {left === undefined
        ? addedText(daysBetween(dayOf(at), now))
        : leftText(left)}
    </span>
  );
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
        // Pasta water, ticked off a list from before it was left out.
        .filter(({ name, from }) => !from || !isByProduct(name))
        .map((item) => {
          const place = chosen.get(item.food) ?? placeFor(item.name);
          return { item, place, useBy: lastDayOf(item, place) };
        })
        .sort(
          (a, b) =>
            (a.useBy ?? "9999").localeCompare(b.useBy ?? "9999") ||
            a.item.name.localeCompare(b.item.name),
        );
  const sections = PLACES.map((place) => ({
    place,
    rows: items.filter((row) => row.place === place),
  })).filter(({ rows }) => rows.length > 0);
  const opened = items.find(({ item }) => item.food === openFood);

  const finish = (item: PantryItem) => {
    change({ type: "use", foods: [item.food] });
    toast.undo(`${item.name} used up`, () =>
      change({ type: "stock", items: [item] }),
    );
  };

  /** Freezing stops the clock on the pack; thawing starts a new one. */
  const move = (item: PantryItem, from: Place, to: Place) => {
    const days = from === "Freezer" ? daysKept(item.name, to) : undefined;
    const frozen = from === "Freezer" || to === "Freezer";
    change(
      { type: "place", food: item.food, place: to },
      ...(frozen
        ? [
            {
              type: "stock" as const,
              items: [{ ...item, useBy: datePlus(now, days) }],
            },
          ]
        : []),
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
              {rows.map(({ item, useBy }) => (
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
                    <Freshness now={now} at={item.at} useBy={useBy} />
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
          name={opened.item.name}
          bought={dayOf(opened.item.at)}
          useBy={opened.useBy}
          today={now}
          place={opened.place}
          onBought={(date) => {
            const at = fromIsoDate(date).getTime();
            change({ type: "stock", items: [{ ...opened.item, at }] });
          }}
          onUseBy={(useBy) =>
            change({ type: "stock", items: [{ ...opened.item, useBy }] })
          }
          onPlace={(place) => move(opened.item, opened.place, place)}
          onClose={() => setOpenFood(undefined)}
        />
      )}
    </div>
  );
};
