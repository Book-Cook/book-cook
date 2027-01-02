import type { Db, Document, Filter } from "mongodb";

import { cookbookIds } from "./cookbooks";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_TIME_MS = 10_000;

/** What counts as using the app: where it is kept, by whom, and when. */
const ACTS = [
  ["recipes", "owner", "createdAt"],
  ["mealPlans", "userId", "createdAt"],
  ["recipe_cooks", "userId", "at"],
  ["recipe_ratings", "userId", "at"],
  ["recipe_views", "userId", "at"],
] as const;

export type Stat = {
  name: string;
  thisWeek: number;
  lastWeek: number;
  /** Absent where old records are deleted. */
  total?: number;
};

/** How much the app is used, over the last seven days and the seven before. */
export const readStats = async (db: Db): Promise<Stat[]> => {
  const now = Date.now();
  const weeks = [now, now - WEEK_MS].map((end) => ({
    $gte: new Date(end - WEEK_MS),
    $lt: new Date(end),
  }));
  const cookbooks = await cookbookIds(db);

  const count = (from: string, filter: Filter<Document>) =>
    db.collection(from).countDocuments(filter, { maxTimeMS: MAX_TIME_MS });

  const added = async (
    name: string,
    from: string,
    at: string,
    filter: Filter<Document> = {},
    hasTotal = true,
  ): Promise<Stat> => {
    const [thisWeek, lastWeek, total] = await Promise.all([
      ...weeks.map((week) => count(from, { ...filter, [at]: week })),
      ...(hasTotal ? [count(from, filter)] : []),
    ]);
    return { name, thisWeek, lastWeek, total };
  };

  const active = async (): Promise<Stat> => {
    const [thisWeek, lastWeek] = await Promise.all(
      weeks.map(async (week) => {
        const people = await Promise.all(
          ACTS.map(([from, by, at]) =>
            db
              .collection(from)
              .distinct(by, { [at]: week }, { maxTimeMS: MAX_TIME_MS }),
          ),
        );
        const everyone = new Set<unknown>(people.flat());
        cookbooks.forEach((id) => everyone.delete(id));
        return everyone.size;
      }),
    );
    return { name: "Active people", thisWeek, lastWeek };
  };

  const byPeople = { owner: { $nin: cookbooks } };
  return Promise.all([
    active(),
    added("New people", "users", "createdAt", {
      email: { $not: /^cookbook:/ },
    }),
    added("Recipes added", "recipes", "createdAt", {
      ...byPeople,
      "copiedFrom.id": { $exists: false },
    }),
    added("Saved from Community", "recipes", "createdAt", {
      ...byPeople,
      "copiedFrom.id": { $exists: true },
    }),
    added("Shared to Community", "recipes", "publishedAt", {
      ...byPeople,
      isPublic: true,
    }),
    added("Cooked", "recipe_cooks", "at", {}, false),
    added("Ratings", "recipe_ratings", "at"),
  ]);
};
