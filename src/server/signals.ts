import type { Collection, Db, ObjectId } from "mongodb";

import { ratingsIn } from "./reviews";
import {
  ANY,
  type RecipeDocument,
  recipesIn,
  SHAREABLE,
  tagsIn,
} from "./shelves";
import { FAN_FOR_MS, FANS_TO_TREND, raisedTrend, WORTH } from "./trend";

type By = { recipeId: ObjectId; userId: string };

const viewsIn = (db: Db): Collection<By & { at: Date }> =>
  db.collection("recipe_views");

/**
 * Counts attention to a recipe, for it and for each of its tags. A tag needs
 * a few people's: one person's would put a rare one above all the rest.
 */
export const raiseTrend = async (
  db: Db,
  { _id, shelf }: Pick<RecipeDocument, "_id" | "shelf">,
  by: string,
  worth: number,
  counts: { adds?: number; views?: number } = {},
): Promise<void> => {
  const trend = raisedTrend(worth);
  const at = new Date();
  const fan = { by: { $literal: by }, at };
  const otherFans = {
    $filter: {
      input: { $ifNull: ["$fans", []] },
      cond: {
        $and: [
          { $ne: ["$$this.by", fan.by] },
          { $gt: ["$$this.at", new Date(at.getTime() - FAN_FOR_MS)] },
        ],
      },
    },
  };
  await Promise.all([
    recipesIn(db).updateOne({ _id }, [
      {
        $set: {
          trend,
          ...Object.fromEntries(
            Object.entries(counts).map(([name, count]) => [
              name,
              { $add: [{ $ifNull: [`$${name}`, 0] }, count] },
            ]),
          ),
        },
      },
    ]),
    tagsIn(db).updateMany(
      { _id: { $in: (shelf?.tags ?? []).filter((tag) => tag !== ANY) } },
      [
        {
          $set: {
            fans: {
              $slice: [{ $concatArrays: [[fan], otherFans] }, FANS_TO_TREND],
            },
          },
        },
        {
          $set: {
            trend: {
              $cond: [
                { $gte: [{ $size: "$fans" }, FANS_TO_TREND] },
                trend,
                "$trend",
              ],
            },
          },
        },
      ],
    ),
  ]);
};

const listed = (db: Db, _id: ObjectId, notBy: string) =>
  recipesIn(db).findOne(
    { _id, isPublic: true, ...SHAREABLE, owner: { $ne: notBy } },
    { projection: { shelf: 1 } },
  );

/** Once a month for each cook, and never their own. */
export const viewShared = async (
  db: Db,
  recipeId: ObjectId,
  userId: string,
): Promise<void> => {
  const recipe = await listed(db, recipeId, userId);
  if (!recipe) {
    return;
  }
  // Records are deleted after a month: see `ensureIndexes`.
  const { upsertedCount } = await viewsIn(db).updateOne(
    { recipeId, userId },
    { $setOnInsert: { at: new Date() } },
    { upsert: true },
  );
  if (upsertedCount > 0) {
    await raiseTrend(db, recipe, userId, WORTH.view, { views: 1 });
  }
};

/**
 * Ranks as if it also had a few middling ratings, so one five-star rating does
 * not beat fifty that average 4.8.
 */
const ASSUMED = { count: 5, stars: 3.5 };
const LOVED = 4;

/**
 * Leaves, changes, or with 0 takes back, this cook's rating. What they wrote
 * stays unless there is new text.
 */
export const rateShared = async (
  db: Db,
  recipeId: ObjectId,
  userId: string,
  stars: number,
  text?: string,
): Promise<boolean> => {
  const recipe = await listed(db, recipeId, userId);
  if (!recipe) {
    return false;
  }
  const mine = { recipeId, userId };
  const before = stars
    ? await ratingsIn(db).findOneAndUpdate(
        mine,
        {
          $set: { stars, at: new Date(), ...(text && { text }) },
          ...(text === "" && { $unset: { text: "" } }),
        },
        { upsert: true },
      )
    : await ratingsIn(db).findOneAndDelete(mine);
  if (!before && !stars) {
    return true;
  }
  const plus = (field: string, change: number) => ({
    $add: [{ $ifNull: [`$stars.${field}`, 0] }, change],
  });
  await recipesIn(db).updateOne({ _id: recipeId }, [
    {
      $set: {
        stars: {
          sum: plus("sum", stars - (before?.stars ?? 0)),
          count: plus("count", (stars ? 1 : 0) - (before ? 1 : 0)),
        },
      },
    },
    {
      $set: {
        rating: {
          $cond: [
            { $gt: ["$stars.count", 0] },
            {
              $round: {
                $divide: [
                  {
                    $multiply: [
                      1000,
                      {
                        $add: ["$stars.sum", ASSUMED.count * ASSUMED.stars],
                      },
                    ],
                  },
                  { $add: ["$stars.count", ASSUMED.count] },
                ],
              },
            },
            "$$REMOVE",
          ],
        },
      },
    },
  ]);
  if (!before && stars >= LOVED) {
    await raiseTrend(db, recipe, userId, WORTH.loved);
  }
  return true;
};

export const ratingBy = (db: Db, recipeId: ObjectId, userId: string) =>
  ratingsIn(db).findOne(
    { recipeId, userId },
    { projection: { stars: 1, text: 1 } },
  );

/** People trusted to pick recipes, by email, separated by commas. */
export const isCurator = (email: string | null | undefined): boolean =>
  Boolean(email) &&
  (process.env.CURATOR_EMAILS ?? "")
    .split(",")
    .map((one) => one.trim().toLowerCase())
    .includes((email ?? "").toLowerCase());

export const featureShared = async (
  db: Db,
  _id: ObjectId,
  isFeatured: boolean,
): Promise<boolean> => {
  const { matchedCount } = await recipesIn(db).updateOne(
    { _id, isPublic: true, ...SHAREABLE },
    isFeatured
      ? { $set: { featuredAt: new Date() } }
      : { $unset: { featuredAt: "" } },
  );
  return matchedCount > 0;
};
