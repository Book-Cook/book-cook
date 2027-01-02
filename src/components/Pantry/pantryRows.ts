import { daysKept, isByProduct, type Place, placeFor } from "src/recipeReader";
import type { GroceryState, PantryItem } from "src/utils/groceryOps";
import { addDays, toIsoDate } from "../Plan/planDates";

export type PantryRow = {
  item: PantryItem;
  place: Place;
  /** The last day it is good for, where that can be told. */
  useBy?: string;
};

/** Worth a reminder with this many days left. */
const SOON_DAYS = 2;

export const datePlus = (date: string, days?: number): string | undefined =>
  days === undefined ? undefined : addDays(date, days);

/** The date on the pack, or else about how long the food keeps. */
const lastDayOf = (
  { name, at, useBy }: PantryItem,
  place: Place,
): string | undefined =>
  useBy ?? datePlus(toIsoDate(new Date(at)), daysKept(name, place));

/** What is at home, first what goes bad first. */
export const pantryRows = ({
  pantry,
  places,
}: Pick<GroceryState, "pantry" | "places">): PantryRow[] => {
  const chosen = new Map(places.map(({ food, place }) => [food, place]));
  return (
    pantry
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
      )
  );
};

/** What is at home and still good. */
export const freshFood = (
  state: Pick<GroceryState, "pantry" | "places">,
  now: string,
): PantryItem[] =>
  pantryRows(state)
    .filter(({ useBy }) => useBy === undefined || useBy >= now)
    .map(({ item }) => item);

/**
 * What needs using in the next days and is in no meal planned by then. Food
 * past its date is left out: it is too late to use it up.
 */
export const dueSoon = (
  rows: PantryRow[],
  now: string,
  planned: { date: string; foods: string[] }[],
): PantryRow[] =>
  rows.filter(
    ({ item, useBy }) =>
      useBy !== undefined &&
      useBy >= now &&
      useBy <= addDays(now, SOON_DAYS) &&
      !planned.some(
        ({ date, foods }) =>
          date >= now && date <= useBy && foods.includes(item.food),
      ),
  );
