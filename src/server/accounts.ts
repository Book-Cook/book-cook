import { ObjectId } from "mongodb";

import { tagsIn } from "./shelves";
import { getMongoClient } from "../clients/mongo";
import { getDb } from "../utils/db";

/**
 * Deletes someone and everything of theirs but photos. Returns the recipes they
 * had published, whose public pages are then to be refreshed.
 */
export const deleteUser = async (id: string): Promise<string[]> => {
  const client = await getMongoClient();
  const db = await getDb();
  const session = client.startSession();
  try {
    return await session.withTransaction(async () => {
      const user = await db
        .collection("users")
        .findOneAndDelete({ _id: new ObjectId(id) }, { session });
      if (!user) {
        throw new Error("User not found");
      }

      // Copies others made stay theirs, but no longer name this person.
      const shared = await db
        .collection("recipes")
        .find(
          { owner: id, publishedAt: { $exists: true } },
          { projection: { _id: 1 }, session },
        )
        .map(({ _id }) => _id.toString())
        .toArray();
      await db
        .collection("recipes")
        .updateMany(
          { "copiedFrom.id": { $in: shared } },
          { $unset: { "copiedFrom.name": "" } },
          { session },
        );
      await db.collection("recipes").deleteMany({ owner: id }, { session });

      // `collections` and `savedRecipes` hold data from retired features.
      for (const name of [
        "mealPlans",
        "groceries",
        "collections",
        "savedRecipes",
        "recipe_reports",
        "recipe_views",
        "recipe_ratings",
        "recipe_cooks",
        "follows",
        "collection_edits",
      ]) {
        await db.collection(name).deleteMany({ userId: id }, { session });
      }
      await tagsIn(db).updateMany(
        { $or: [{ cooks: id }, { "fans.by": id }] },
        { $pull: { cooks: id, fans: { by: id } } },
        { session },
      );
      await db.collection("follows").deleteMany({ cook: id }, { session });
      await db
        .collection<{ sharedWithUsers: string[] }>("users")
        .updateMany(
          { sharedWithUsers: user.email },
          { $pull: { sharedWithUsers: user.email } },
          { session },
        );
      return shared;
    });
  } finally {
    await session.endSession();
  }
};
