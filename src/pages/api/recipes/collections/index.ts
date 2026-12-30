import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import type { Session } from "next-auth";
import { getServerSession } from "next-auth";
import { z } from "zod";

import {
  collectionEditsOf,
  forgetCollection,
  recordCollectionEdit,
} from "src/server/collectionEdits";
import {
  collectionName,
  collectionsOf,
  MAX_COLLECTION_NAME,
} from "src/utils/collections";
import type { Tagged } from "src/utils/collections";
import { getDb } from "src/utils/db";
import { withDishEmoji } from "src/utils/recipeEmoji";

import { authOptions } from "../../auth/[...nextauth]";

const recipeIds = z
  .array(z.string().refine((id) => ObjectId.isValid(id)))
  .max(1000)
  .transform((ids) => ids.map((id) => new ObjectId(id)));

const changeSchema = z.object({
  name: z.string().transform(collectionName).pipe(z.string().min(1).max(200)),
  // Kept as stored, which may be from before names were tidied.
  from: z.string().min(1).max(200).optional(),
  add: recipeIds,
  remove: recipeIds,
  isDeleted: z.boolean().optional(),
});

/** Applies the change to the cook's own recipes only, as `changedTags` does. */
const changeCollection = async (
  owner: string,
  { name, from, add, remove, isDeleted }: z.infer<typeof changeSchema>,
): Promise<void> => {
  const db = await getDb();
  const recipes = db.collection<{ owner: string; tags: string[] }>("recipes");
  if (isDeleted) {
    await recipes.updateMany(
      { owner, tags: { $eq: name } },
      { $pull: { tags: name } },
    );
    await forgetCollection(db, owner, name);
    return;
  }
  if (from !== undefined && from !== name) {
    // Added before the old name goes, so stopping halfway loses nothing.
    await recipes.updateMany(
      { owner, tags: { $eq: from } },
      { $addToSet: { tags: name } },
    );
    await recipes.updateMany(
      { owner, tags: { $eq: from } },
      { $pull: { tags: from } },
    );
    await forgetCollection(db, owner, from);
  }
  if (remove.length > 0) {
    await recipes.updateMany(
      { owner, _id: { $in: remove }, tags: { $eq: name } },
      { $pull: { tags: name } },
    );
  }
  if (add.length > 0) {
    await recipes.updateMany(
      { owner, _id: { $in: add } },
      { $addToSet: { tags: name } },
    );
  }
  await recordCollectionEdit(db, owner, [name]);
};

/**
 * GET lists the collections across the recipes the user can see (their own
 * plus those shared with them), scoped the same way as GET /api/recipes.
 * POST creates, renames, fills or deletes one.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", ["GET", "POST"]);
    return res
      .status(405)
      .json({ message: `Method ${req.method} not allowed` });
  }

  const session: Session | null = await getServerSession(req, res, authOptions);
  if (!session?.user?.id || !session.user.email) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (req.method === "POST") {
    const change = changeSchema.safeParse(req.body);
    if (
      !change.success ||
      (change.data.name.length > MAX_COLLECTION_NAME &&
        change.data.name !== change.data.from)
    ) {
      return res.status(400).json({ message: "Invalid request body." });
    }
    try {
      await changeCollection(session.user.id, change.data);
      return res.status(200).json({ message: "Collection saved" });
    } catch (error) {
      console.error("Failed to change collection:", error);
      return res.status(500).json({ message: "Internal Server Error" });
    }
  }

  try {
    const db = await getDb();

    const owners = [session.user.id];

    try {
      // Owners are stored by user id, so shared collections are matched by
      // the sharing user's _id rather than their email
      const sharedOwners = await db
        .collection("users")
        .find(
          { sharedWithUsers: session.user.email },
          { projection: { _id: 1 } },
        )
        .map((user) => user._id.toString())
        .toArray();

      owners.push(...sharedOwners);
    } catch (dbError) {
      console.error("Error fetching shared owners:", dbError);
      // Own collections are still returned; shared ones are skipped on error.
    }

    const [recipes, edits] = await Promise.all([
      db
        .collection<Tagged & { owner: string }>("recipes")
        .find(
          { owner: { $in: owners }, "tags.0": { $exists: true } },
          {
            projection: {
              tags: 1,
              title: 1,
              emoji: 1,
              imageURL: 1,
              createdAt: 1,
            },
          },
        )
        .sort({ createdAt: -1, _id: -1 })
        .toArray(),
      collectionEditsOf(db, session.user.id, owners),
    ]);

    return res
      .status(200)
      .json(
        collectionsOf(
          recipes.map(withDishEmoji),
          (name) => edits.editedAt.get(name),
          edits.kept,
        ),
      );
  } catch (error) {
    console.error("Failed to fetch collections:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
