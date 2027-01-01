import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";

import {
  MAX_DAY_ITEMS,
  planItemsOf,
  planOpSchema,
  planRangeSchema,
} from "src/server/mealPlan";
import { getDb } from "src/utils/db";
import { applyPlanOp, datesOf } from "src/utils/mealPlanOps";
import { mealEmoji, withDishEmoji } from "src/utils/recipeEmoji";
import { authOptions } from "../auth/[...nextauth]";

const ALLOWED_METHODS = ["GET", "POST"];

type Viewer = { id: string; email?: string | null };

/** People who share their recipes with this user. */
const sharerIds = async (viewer: Viewer): Promise<string[]> => {
  if (!viewer.email) {
    return [];
  }
  const db = await getDb();
  const sharers = await db
    .collection("users")
    .find({ sharedWithUsers: viewer.email }, { projection: { _id: 1 } })
    .toArray();
  return sharers.map((user) => String(user._id));
};

/** Titles and pictures of the planned recipes this user may see. */
const recipeSummaries = async (
  recipeIds: string[],
  viewer: Viewer,
  sharers: string[],
) => {
  if (recipeIds.length === 0) {
    return new Map<string, Record<string, unknown>>();
  }
  const db = await getDb();
  const recipes = await db
    .collection("recipes")
    .find({
      _id: { $in: recipeIds.map((id) => new ObjectId(id)) },
      $or: [
        { owner: viewer.id },
        { isPublic: true, hidden: { $ne: true } },
        { owner: { $in: sharers } },
      ],
    })
    .project({ title: 1, emoji: 1, imageURL: 1 })
    .toArray();
  return new Map(
    recipes.map(
      ({ _id, ...recipe }) => [String(_id), withDishEmoji(recipe)] as const,
    ),
  );
};

async function handleGet(
  req: NextApiRequest,
  res: NextApiResponse,
  viewer: Viewer,
) {
  const range = planRangeSchema.safeParse({
    start: req.query.start,
    end: req.query.end,
  });
  if (!range.success) {
    return res.status(400).json({ message: "Pass start and end dates" });
  }
  const db = await getDb();
  const [docs, sharers] = await Promise.all([
    db
      .collection("mealPlans")
      .find({
        userId: viewer.id,
        date: { $gte: range.data.start, $lte: range.data.end },
      })
      .sort({ date: 1 })
      .toArray(),
    sharerIds(viewer),
  ]);
  const days = docs.map((doc) => ({
    date: doc.date as string,
    items: planItemsOf(doc),
  }));
  const recipeIds = [
    ...new Set(
      days.flatMap(({ items }) =>
        items.flatMap((item) => ("recipeId" in item ? [item.recipeId] : [])),
      ),
    ),
  ];
  const recipes = await recipeSummaries(recipeIds, viewer, sharers);
  return res.status(200).json({
    days: days
      .filter(({ items }) => items.length > 0)
      .map(({ date, items }) => ({
        date,
        items: items.map((item) =>
          "recipeId" in item
            ? { ...item, recipe: recipes.get(item.recipeId) ?? null }
            : { ...item, emoji: mealEmoji(item.note) },
        ),
      })),
  });
}

async function handlePost(
  req: NextApiRequest,
  res: NextApiResponse,
  viewer: Viewer,
) {
  const op = planOpSchema.safeParse(req.body);
  if (!op.success) {
    return res.status(400).json({ message: "Invalid change" });
  }
  const db = await getDb();
  const plans = db.collection("mealPlans");
  const dates = datesOf(op.data);
  const docs = await plans
    .find({ userId: viewer.id, date: { $in: dates } })
    .toArray();
  const current = new Map(
    docs.map((doc) => [doc.date as string, planItemsOf(doc)]),
  );
  const changed = applyPlanOp(op.data, (date) => current.get(date) ?? []);
  if (changed.some(({ items }) => items.length > MAX_DAY_ITEMS)) {
    return res.status(400).json({ message: "That day is full" });
  }
  if (changed.length > 0) {
    const now = new Date();
    await plans.bulkWrite(
      changed.map(({ date, items }) => ({
        updateOne: {
          // $eq keeps a stray object from acting as a query operator.
          filter: { userId: viewer.id, date: { $eq: date } },
          update: {
            $set: { items, updatedAt: now },
            // The old hourly planner's fields, now read into `items`.
            $unset: { meals: "" },
            $setOnInsert: { createdAt: now },
          },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  }
  return res.status(200).json({ days: changed });
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (!req.method || !ALLOWED_METHODS.includes(req.method)) {
    res.setHeader("Allow", ALLOWED_METHODS);
    return res
      .status(405)
      .json({ message: `Method ${req.method} not allowed` });
  }
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ message: "Unauthorized. Please log in." });
  }
  const viewer = { id: session.user.id, email: session.user.email };
  try {
    return req.method === "GET"
      ? await handleGet(req, res, viewer)
      : await handlePost(req, res, viewer);
  } catch (error) {
    console.error("Meal plan request failed:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
