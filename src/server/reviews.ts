import type { Collection, Db, Filter } from "mongodb";
import { ObjectId } from "mongodb";

import { namesOf } from "./names";

export const MAX_REVIEW_LENGTH = 1000;
const REVIEWS_PER_PAGE = 10;
const REPORTS_TO_HIDE = 3;

/** A cook's stars for a recipe, and what they wrote with them. */
export type Rating = {
  recipeId: ObjectId;
  userId: string;
  stars: number;
  text?: string;
  /** Absent on those from before reviews. */
  at?: Date;
  /** Who reported it. */
  reports?: string[];
  hidden?: boolean;
};

export const ratingsIn = (db: Db): Collection<Rating> =>
  db.collection("recipe_ratings");

type Cursor = { at: Date; id: ObjectId };

export const readReviewCursor = (cursor: string): Cursor | undefined => {
  const [, at, id] = /^(\d{1,15})_([a-f\d]{24})$/.exec(cursor) ?? [];
  return id ? { at: new Date(Number(at)), id: new ObjectId(id) } : undefined;
};

/** What others wrote, the newest first; the viewer's own comes elsewhere. */
export const listReviews = async (
  db: Db,
  recipeId: ObjectId,
  viewer: string | undefined,
  after?: Cursor,
) => {
  const shown: Filter<Rating> = {
    recipeId,
    text: { $exists: true },
    hidden: { $ne: true },
    ...(viewer && { userId: { $ne: viewer }, reports: { $ne: viewer } }),
    ...(after && {
      $or: [
        { at: { $lt: after.at } },
        { at: after.at, _id: { $lt: after.id } },
      ],
    }),
  };
  const [found, counts] = await Promise.all([
    ratingsIn(db)
      .find(shown)
      .sort({ at: -1, _id: -1 })
      .limit(REVIEWS_PER_PAGE + 1)
      .toArray(),
    after
      ? undefined
      : ratingsIn(db)
          .aggregate<{ _id: number; count: number }>([
            { $match: { recipeId } },
            { $group: { _id: "$stars", count: { $sum: 1 } } },
          ])
          .toArray(),
  ]);
  const page = found.slice(0, REVIEWS_PER_PAGE);
  const names = await namesOf(
    db,
    page.map(({ userId }) => userId),
  );
  const last = page.at(-1);
  return {
    reviews: page.map(({ _id, userId, stars, text = "", at }) => ({
      id: _id.toString(),
      name: names.get(userId) ?? "A cook",
      stars,
      text,
      at,
    })),
    /** How many gave one star, two, and so on; with the first page. */
    spread:
      counts &&
      [1, 2, 3, 4, 5].map(
        (stars) => counts.find(({ _id }) => _id === stars)?.count ?? 0,
      ),
    next:
      last && found.length > REVIEWS_PER_PAGE
        ? `${Number(last.at)}_${last._id.toString()}`
        : undefined,
  };
};

/** Hides it from whoever reports it, and from everyone after a few do. */
export const reportReview = async (
  db: Db,
  recipeId: ObjectId,
  _id: ObjectId,
  userId: string,
): Promise<void> => {
  await ratingsIn(db).updateOne({ _id, recipeId }, [
    {
      $set: {
        reports: {
          $setUnion: [{ $ifNull: ["$reports", []] }, [{ $literal: userId }]],
        },
      },
    },
    {
      $set: {
        hidden: { $gte: [{ $size: "$reports" }, REPORTS_TO_HIDE] },
      },
    },
  ]);
};
