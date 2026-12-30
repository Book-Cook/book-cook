import type { Collection, Db } from "mongodb";

/** When each of a cook's collections last gained, lost or changed something. */
type CollectionEdit = { userId: string; name: string; editedAt: Date };

const editsIn = (db: Db): Collection<CollectionEdit> =>
  db.collection("collection_edits");

export const recordCollectionEdit = async (
  db: Db,
  userId: string,
  names: string[],
): Promise<void> => {
  if (names.length === 0) {
    return;
  }
  const editedAt = new Date();
  await editsIn(db).bulkWrite(
    names.map((name) => ({
      updateOne: {
        filter: { userId: { $eq: userId }, name: { $eq: name } },
        update: { $set: { editedAt } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
};

/** For a recipe whose collections changed. */
export const recordCollectionEdits = (
  db: Db,
  userId: string,
  before: string[] | null | undefined,
  after: string[],
): Promise<void> => {
  const old = before ?? [];
  return recordCollectionEdit(db, userId, [
    ...new Set([
      ...after.filter((name) => !old.includes(name)),
      ...old.filter((name) => !after.includes(name)),
    ]),
  ]);
};

/** The latest edit of each collection across these cooks. */
export const collectionEditsOf = async (
  db: Db,
  userIds: string[],
): Promise<Map<string, Date>> => {
  const edits = await editsIn(db)
    .find({ userId: { $in: userIds } })
    .sort({ editedAt: 1 })
    .toArray();
  return new Map(edits.map(({ name, editedAt }) => [name, editedAt]));
};
