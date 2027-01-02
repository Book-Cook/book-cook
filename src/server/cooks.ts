import type { Db } from "mongodb";
import { ObjectId } from "mongodb";

import { type Cook, VISITOR } from "./community";
import { isCookbook } from "./cookbooks";
import { recipesIn } from "./shelves";

const followsIn = (db: Db) =>
  db.collection<{ userId: string; cook: string }>("follows");

/** Only someone sharing recipes under their name has a page others can open. */
export const readCook = async (db: Db, id: string, viewer = VISITOR) => {
  const isYou = id === viewer;
  const [user, recipes, followers, follow] = await Promise.all([
    db
      .collection<{ name?: string; email?: string }>("users")
      .findOne(
        { _id: new ObjectId(id) },
        { projection: { name: 1, email: 1 } },
      ),
    recipesIn(db).countDocuments({
      owner: id,
      isPublic: true,
      "shelf.at": { $exists: true },
      publishedAt: { $exists: true },
    }),
    followsIn(db).countDocuments({ cook: id }),
    followsIn(db).findOne({ userId: viewer, cook: id }),
  ]);
  if (!user?.name || (recipes === 0 && !isYou)) {
    return null;
  }
  const cook: Cook = { id, name: user.name };
  return {
    ...cook,
    recipes,
    followers,
    isFollowing: follow !== null,
    isYou,
    isCookbook: isCookbook(user.email),
  };
};

export const setFollow = async (
  db: Db,
  cook: string,
  userId: string,
  isFollowing: boolean,
): Promise<void> => {
  if (isFollowing) {
    await followsIn(db).updateOne(
      { userId, cook },
      { $setOnInsert: { userId, cook } },
      { upsert: true },
    );
  } else {
    await followsIn(db).deleteOne({ userId, cook });
  }
};
