import type { Db } from "mongodb";

import { tagsFor } from "./autoTags";
import { recipesIn, shelve } from "./shelves";
import { DEFAULT_EMOJI } from "../utils/recipeEmoji";
import type { CookbookRecipe } from "../utils/splitCookbook";

/**
 * A cookbook is a user nobody can sign in as: this stands where their email
 * would, which Google could never vouch for.
 */
const COOKBOOK = "cookbook:";

export const isCookbook = (email: string | undefined): boolean =>
  email?.startsWith(COOKBOOK) ?? false;

export const cookbookIds = async (db: Db): Promise<string[]> => {
  const cookbooks = await db
    .collection("users")
    .find({ email: new RegExp(`^${COOKBOOK}`) }, { projection: { _id: 1 } })
    .toArray();
  return cookbooks.map(({ _id }) => _id.toString());
};

/**
 * Publishes recipes under a cookbook's name, making the cookbook if it is new.
 * One it already has, by title, is brought up to date. Returns its id.
 */
export const addToCookbook = async (
  db: Db,
  name: string,
  recipes: CookbookRecipe[],
): Promise<string> => {
  const now = new Date();
  const cookbook = await db
    .collection("users")
    .findOneAndUpdate(
      { email: COOKBOOK + name.toLowerCase() },
      { $set: { name }, $setOnInsert: { createdAt: now, sharedWithUsers: [] } },
      { upsert: true, returnDocument: "after", projection: { _id: 1 } },
    );
  if (!cookbook) {
    throw new Error("The cookbook wasn't saved");
  }
  const owner = cookbook._id.toString();
  await recipesIn(db).bulkWrite(
    recipes.flatMap(({ title, data }) => {
      const tags = tagsFor({ title, data });
      return [
        {
          updateOne: {
            filter: { owner, title, data: { $ne: data } },
            update: { $set: { data, tags, editedAt: now } },
          },
        },
        {
          updateOne: {
            filter: { owner, title },
            update: {
              $setOnInsert: {
                data,
                tags,
                autoTagged: true,
                isPublic: true,
                publishedAt: now,
                createdAt: now,
                emoji: DEFAULT_EMOJI,
                imageURL: "",
              },
            },
            upsert: true,
          },
        },
      ];
    }),
  );
  const saved = await recipesIn(db)
    .find(
      { owner, title: { $in: recipes.map(({ title }) => title) } },
      { projection: { _id: 1 } },
    )
    .toArray();
  await Promise.all(saved.map(({ _id }) => shelve(db, _id)));
  return owner;
};
