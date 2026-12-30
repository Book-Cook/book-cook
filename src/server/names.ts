import type { Db } from "mongodb";
import { ObjectId } from "mongodb";

/** What cooks are called, by user id. */
export const namesOf = async (
  db: Db,
  owners: string[],
): Promise<Map<string, string>> => {
  const ids = [...new Set(owners)].filter((id) => ObjectId.isValid(id));
  const users = await db
    .collection<{ name?: string }>("users")
    .find(
      { _id: { $in: ids.map((id) => new ObjectId(id)) } },
      { projection: { name: 1 } },
    )
    .toArray();
  return new Map(
    users.flatMap(({ _id, name }) => (name ? [[_id.toString(), name]] : [])),
  );
};
