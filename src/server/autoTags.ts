import type { Db, ObjectId } from "mongodb";

import { shelfFor } from "../recipeReader";
import { mainTags } from "../utils/communityTags";

type Untagged = {
  _id: ObjectId;
  owner: string;
  title?: string;
  data?: unknown;
  tags?: string[];
  createdAt: Date;
  /** It has been given its tags; from then on they are the cook's to change. */
  autoTagged?: boolean;
};

/** Still being written before then. */
const SETTLED_MS = 10 * 60 * 1000;
const TAGGED_PER_REQUEST = 200;

export const tagsFor = (recipe: {
  title?: string;
  data?: unknown;
  tags?: string[];
}): string[] => mainTags(shelfFor(recipe).tags);

/** Gives a cook's untagged recipes the tags that describe them, once each. */
export const tagUntagged = async (db: Db, owner: string): Promise<void> => {
  const recipes = db.collection<Untagged>("recipes");
  const untagged = await recipes
    .find(
      {
        owner,
        autoTagged: { $exists: false },
        "tags.0": { $exists: false },
        createdAt: { $lt: new Date(Date.now() - SETTLED_MS) },
      },
      { projection: { title: 1, data: 1 } },
    )
    .limit(TAGGED_PER_REQUEST)
    .toArray();
  if (untagged.length === 0) {
    return;
  }
  await recipes.bulkWrite(
    untagged.map((recipe) => ({
      updateOne: {
        // Tagged by its cook meanwhile: left as they put it.
        filter: { _id: recipe._id, "tags.0": { $exists: false } },
        update: { $set: { tags: tagsFor(recipe), autoTagged: true } },
      },
    })),
    { ordered: false },
  );
};
