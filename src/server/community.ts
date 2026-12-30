import { CopyObjectCommand } from "@aws-sdk/client-s3";
import type { Collection, Db, Filter } from "mongodb";
import { MongoServerError, ObjectId } from "mongodb";

import { r2, R2_BUCKET, R2_PUBLIC_URL } from "../lib/r2";
import {
  CATEGORIES,
  type Category,
  type Shelf,
  SHELF_VERSION,
  shelfFor,
} from "../recipeReader";
import { withDishEmoji } from "../utils/recipeEmoji";

import { randomUUID } from "node:crypto";

export type RecipeDocument = {
  _id: ObjectId;
  owner: string;
  isPublic: boolean;
  title: string;
  data: string | null;
  tags: string[];
  createdAt: Date;
  emoji: string;
  imageURL: string;
  sourceUrl?: string;
  publishedAt?: Date;
  copiedFrom?: { id: string; name?: string };
  /** Reported by enough people that nobody else is shown it. */
  hidden?: boolean;
  shelf?: Shelf;
};

export type SharedRecipe = Pick<
  RecipeDocument,
  "title" | "emoji" | "imageURL" | "createdAt"
> & {
  _id: string;
  creatorName?: string;
  data?: string;
};

const REPORTS_TO_HIDE = 3;
/** Recipes given their categories per request; the rest follow on the next. */
const SHELVES_PER_REQUEST = 200;

/**
 * Only a cook's own work can be shared: not another site's recipe, nor
 * someone else's from here.
 */
export const SHAREABLE = {
  sourceUrl: { $exists: false },
  copiedFrom: { $exists: false },
  hidden: { $ne: true },
};

const LISTED: Filter<RecipeDocument> = {
  isPublic: true,
  ...SHAREABLE,
  title: { $nin: ["", "Untitled", "Untitled Recipe"] },
};

export const recipesIn = (db: Db): Collection<RecipeDocument> =>
  db.collection<RecipeDocument>("recipes");

/** Works out the categories of recipes shared or changed since last time. */
const fillShelves = async (db: Db): Promise<void> => {
  const unsorted = await recipesIn(db)
    .find(
      { ...LISTED, "shelf.v": { $ne: SHELF_VERSION } },
      { projection: { title: 1, data: 1, tags: 1 } },
    )
    .limit(SHELVES_PER_REQUEST)
    .toArray();
  if (unsorted.length === 0) {
    return;
  }
  await recipesIn(db).bulkWrite(
    unsorted.map((recipe) => {
      const { _id, title, data } = recipe;
      return {
        updateOne: {
          // Edited meanwhile: left for the next request.
          filter: { _id, title: { $eq: title }, data: { $eq: data } },
          update: { $set: { shelf: shelfFor(recipe) } },
        },
      };
    }),
    { ordered: false },
  );
};

/** What cooks are called, by user id. */
const namesOf = async (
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

/** Only what a stranger may see: no owner, and none of their collections. */
const asShared = (
  recipe: RecipeDocument,
  names: Map<string, string>,
): SharedRecipe => {
  const { _id, title, emoji, imageURL, createdAt, publishedAt } =
    withDishEmoji(recipe);
  return {
    _id: _id.toString(),
    title,
    emoji,
    imageURL,
    createdAt: publishedAt ?? createdAt,
    // Recipes made public before names were shown were not shared with one.
    creatorName: publishedAt && names.get(recipe.owner),
  };
};

const reportedBy = async (db: Db, userId: string): Promise<ObjectId[]> =>
  db
    .collection<{ recipeId: ObjectId; userId: string }>("recipe_reports")
    .find({ userId }, { projection: { recipeId: 1 } })
    .map(({ recipeId }) => recipeId)
    .toArray();

export const listCommunity = async (
  db: Db,
  viewer: string,
  {
    search,
    category,
    offset,
    limit,
  }: { search: string; category?: Category; offset: number; limit: number },
) => {
  await fillShelves(db);
  const listed: Filter<RecipeDocument> = {
    ...LISTED,
    _id: { $nin: await reportedBy(db, viewer) },
  };
  const words = search.split(/\s+/).filter(Boolean).slice(0, 5);
  const query: Filter<RecipeDocument> = {
    ...listed,
    ...(category && { "shelf.categories": { $eq: category } }),
    ...(words.length > 0 && {
      $and: words.map((word) => {
        // Matched literally: "(" would otherwise be read as a pattern.
        const $regex = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const matches = { $regex, $options: "i" };
        return { $or: [{ title: matches }, { "shelf.foods": matches }] };
      }),
    }),
  };
  const [found, totalCount, categories] = await Promise.all([
    recipesIn(db)
      .aggregate<RecipeDocument>([
        { $match: query },
        { $project: { data: 0, shelf: 0, tags: 0 } },
        // Older ones have no shared date.
        { $addFields: { since: { $ifNull: ["$publishedAt", "$createdAt"] } } },
        { $sort: { since: -1, _id: -1 } },
        { $skip: offset },
        { $limit: limit },
      ])
      .toArray(),
    recipesIn(db).countDocuments(query),
    recipesIn(db).distinct("shelf.categories", listed),
  ]);
  const names = await namesOf(
    db,
    found.map(({ owner }) => owner),
  );
  return {
    recipes: found.map((recipe) => asShared(recipe, names)),
    totalCount,
    categories: CATEGORIES.filter((one) => categories.includes(one)),
  };
};

const findShared = (db: Db, id: string): Promise<RecipeDocument | null> =>
  recipesIn(db).findOne({
    _id: new ObjectId(id),
    isPublic: true,
    hidden: { $ne: true },
  });

const copyOf = (db: Db, owner: string, id: string) =>
  recipesIn(db).findOne(
    { owner, "copiedFrom.id": { $eq: id } },
    { projection: { _id: 1 } },
  );

export const readShared = async (db: Db, id: string, viewer?: string) => {
  const recipe = await findShared(db, id);
  if (!recipe) {
    return null;
  }
  const [names, copy] = await Promise.all([
    namesOf(db, [recipe.owner]),
    viewer ? copyOf(db, viewer, id) : null,
  ]);
  const own = viewer && recipe.owner === viewer ? id : undefined;
  return {
    ...asShared(recipe, names),
    data: recipe.data ?? "",
    /** The viewer's own recipe, or the copy they added. */
    inLibrary: own ?? copy?._id.toString(),
  };
};

/**
 * Gives the copy its own photo, as closing an account deletes every photo
 * that person stored. Keeps the link when it can't be copied.
 */
const copyPhoto = async (url: string, owner: string): Promise<string> => {
  const key = url.startsWith(`${R2_PUBLIC_URL}/`)
    ? url.slice(R2_PUBLIC_URL.length + 1)
    : "";
  const extension = /^uploads\/public\/[\w/-]+\.(\w{1,5})$/.exec(key)?.[1];
  if (!extension) {
    return url;
  }
  const copy = `uploads/public/${owner}/${randomUUID()}.${extension}`;
  try {
    await r2.send(
      new CopyObjectCommand({
        Bucket: R2_BUCKET,
        CopySource: `${R2_BUCKET}/${key}`,
        Key: copy,
      }),
    );
    return `${R2_PUBLIC_URL}/${copy}`;
  } catch (error) {
    console.error("Failed to copy a shared recipe's photo:", error);
    return url;
  }
};

/** Puts a copy in the cook's library, once; it is theirs to change. */
export const addShared = async (
  db: Db,
  id: string,
  owner: string,
): Promise<string | null> => {
  const recipe = await findShared(db, id);
  if (!recipe) {
    return null;
  }
  if (recipe.owner === owner) {
    return id;
  }
  const existing = await copyOf(db, owner, id);
  if (existing) {
    return existing._id.toString();
  }
  const names = await namesOf(db, [recipe.owner]);
  const { creatorName } = asShared(recipe, names);
  try {
    const { insertedId } = await recipesIn(db).insertOne({
      _id: new ObjectId(),
      owner,
      isPublic: false,
      title: recipe.title,
      data: recipe.data,
      tags: [],
      createdAt: new Date(),
      emoji: recipe.emoji,
      imageURL: recipe.imageURL ? await copyPhoto(recipe.imageURL, owner) : "",
      ...(recipe.sourceUrl && { sourceUrl: recipe.sourceUrl }),
      copiedFrom: { id, ...(creatorName && { name: creatorName }) },
    });
    return insertedId.toString();
  } catch (error) {
    // Two taps at once: the other one made it.
    if (error instanceof MongoServerError && error.code === 11000) {
      return (await copyOf(db, owner, id))?._id.toString() ?? null;
    }
    throw error;
  }
};

export const reportShared = async (
  db: Db,
  id: string,
  userId: string,
): Promise<void> => {
  const recipeId = new ObjectId(id);
  const reports = db.collection("recipe_reports");
  await reports.updateOne(
    { recipeId, userId },
    { $setOnInsert: { createdAt: new Date() } },
    { upsert: true },
  );
  if ((await reports.countDocuments({ recipeId })) >= REPORTS_TO_HIDE) {
    await recipesIn(db).updateOne(
      { _id: recipeId },
      { $set: { hidden: true } },
    );
  }
};
