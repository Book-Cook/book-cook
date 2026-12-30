import type { AnyBulkWriteOperation } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";

import type { Place } from "src/recipeReader";
import { groceryOpsOf } from "src/server/groceries";
import { getDb } from "src/utils/db";
import {
  type GroceryOp,
  type GroceryState,
  TYPED_FOOD,
} from "src/utils/groceryOps";
import { authOptions } from "../auth/[...nextauth]";

const ALLOWED_METHODS = ["GET", "POST"];

const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_TICKS_MS = 60 * DAY_MS;
const KEEP_TYPED_MS = 2 * DAY_MS;

const MAX_DOCS = 5000;

/** One per tick, typed item, pantry item and chosen place, so two devices never overwrite each other. */
type GroceryDoc = {
  /** Starts with the cook's id, which also makes it the index to read by. */
  _id: string;
  userId: string;
  text?: string;
  /** The meal or typed item. For the pantry, the one it was bought for. */
  entry?: string;
  food?: string;
  scale?: number;
  place?: Place;
  useBy?: string;
  at: number;
};

const groceries = async () =>
  (await getDb()).collection<GroceryDoc>("groceries");

const tickId = (userId: string, entry: string, food: string): string =>
  `${userId}/tick/${entry}/${food}`;

const typedId = (userId: string, id: string): string => `${userId}/typed/${id}`;

const pantryId = (userId: string, food: string): string =>
  `${userId}/pantry/${food}`;

const placeId = (userId: string, food: string): string =>
  `${userId}/place/${food}`;

const docsOf = async (userId: string): Promise<GroceryDoc[]> =>
  (await groceries())
    // "0" is the character after "/".
    .find({ _id: { $gte: `${userId}/`, $lt: `${userId}0` } })
    .sort({ _id: 1 })
    .limit(MAX_DOCS)
    .toArray();

const stateOf = (docs: GroceryDoc[]): GroceryState => ({
  ticks: docs.flatMap(({ entry, food, scale, at }) =>
    entry !== undefined && food !== undefined && scale !== undefined
      ? [{ entry, food, scale, at }]
      : [],
  ),
  extras: docs.flatMap(({ entry, food, text }) =>
    entry !== undefined && food === undefined && text !== undefined
      ? [{ id: entry, text }]
      : [],
  ),
  pantry: docs.flatMap(({ entry, food, text, at, useBy }) =>
    food !== undefined && text !== undefined
      ? [
          {
            food,
            name: text,
            ...(entry && { from: entry }),
            at,
            ...(useBy && { useBy }),
          },
        ]
      : [],
  ),
  places: docs.flatMap(({ food, place }) =>
    food !== undefined && place !== undefined ? [{ food, place }] : [],
  ),
});

const writesFor = (
  userId: string,
  op: GroceryOp,
  now: number,
): AnyBulkWriteOperation<GroceryDoc>[] => {
  const upsert = (_id: string, fields: Omit<GroceryDoc, "_id" | "userId">) => ({
    updateOne: {
      // $eq keeps a stray object from acting as a query operator.
      filter: { _id: { $eq: _id } },
      update: { $set: { ...fields, userId } },
      upsert: true,
    },
  });
  const remove = (_id: string) => ({
    deleteOne: { filter: { _id: { $eq: _id } } },
  });
  switch (op.type) {
    case "tick":
      return op.items.map(({ entry, food, scale }) =>
        upsert(tickId(userId, entry, food), { entry, food, scale, at: now }),
      );
    case "untick":
      return op.items.map(({ entry, food }) =>
        remove(tickId(userId, entry, food)),
      );
    case "add":
      return [
        upsert(typedId(userId, op.id), {
          entry: op.id,
          text: op.text,
          at: now,
        }),
      ];
    case "remove":
      return [
        remove(typedId(userId, op.id)),
        remove(tickId(userId, op.id, TYPED_FOOD)),
      ];
    case "stock":
      return op.items.map(({ food, name, from, at = now, useBy }) => {
        const { updateOne } = upsert(pantryId(userId, food), {
          food,
          text: name,
          at,
          ...(useBy && { useBy }),
        });
        return {
          updateOne: {
            ...updateOne,
            update: {
              ...updateOne.update,
              // Bought again, so an earlier pack's date is gone.
              ...(!useBy && { $unset: { useBy: "" } }),
              ...(from && { $setOnInsert: { entry: from } }),
            },
          },
        };
      });
    case "place":
      return [
        upsert(placeId(userId, op.food), {
          food: op.food,
          place: op.place,
          at: now,
        }),
      ];
    case "use":
      return op.foods.map((food) => remove(pantryId(userId, food)));
  }
};

/** Forgets what was bought long ago, and typed items once they were bought. */
const withoutOld = async (
  docs: GroceryDoc[],
  now: number,
): Promise<GroceryDoc[]> => {
  const oldTicks = docs.filter(
    ({ food, scale, at }) =>
      scale !== undefined &&
      now - at > (food === TYPED_FOOD ? KEEP_TYPED_MS : KEEP_TICKS_MS),
  );
  if (oldTicks.length === 0) {
    return docs;
  }
  const bought = new Set(oldTicks.map(({ entry }) => entry));
  const old = new Set(
    docs
      .filter(
        (doc) =>
          oldTicks.includes(doc) ||
          (doc.food === undefined && bought.has(doc.entry)),
      )
      .map(({ _id }) => _id),
  );
  await (await groceries()).deleteMany({ _id: { $in: [...old] } });
  return docs.filter(({ _id }) => !old.has(_id));
};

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
  const userId = session?.user?.id;
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized. Please log in." });
  }
  try {
    if (req.method === "GET") {
      return res.status(200).json(stateOf(await docsOf(userId)));
    }
    const ops = groceryOpsOf(req.body);
    if (!ops) {
      return res.status(400).json({ message: "Invalid changes" });
    }
    const now = Date.now();
    const writes = ops.flatMap((op) => writesFor(userId, op, now));
    if (writes.length > 0) {
      await (await groceries()).bulkWrite(writes);
    }
    const docs = await withoutOld(await docsOf(userId), now);
    return res.status(200).json(stateOf(docs));
  } catch (error) {
    console.error("Groceries request failed:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
