import type { Collection, Db, ObjectId } from "mongodb";
import { MongoServerError } from "mongodb";

import { startsOf } from "./tagStarts";
import { trendAt, WORTH } from "./trend";
import { type DishName, SHELF_VERSION, shelfFor } from "../recipeReader";

export type RecipeDocument = {
  _id: ObjectId;
  owner: string;
  isPublic: boolean;
  /** Anyone with its link can see it, though it isn't in Community. */
  hasLink?: boolean;
  title: string;
  data: string | null;
  tags: string[];
  createdAt: Date;
  emoji: string;
  imageURL: string;
  sourceUrl?: string;
  publishedAt?: Date;
  /** When its name, text or photo last changed. */
  editedAt?: Date;
  /**
   * The shared recipe this began as a copy of. `root`: what that one, or the
   * one before it, began as. `wording`: see `wordingOf`. `duplicate`: set on
   * those made on purpose, as saving it twice only makes one.
   */
  copiedFrom?: {
    id: string;
    name?: string;
    root?: string;
    wording?: string;
    duplicate?: string;
  };
  /** Reported by enough people that nobody else is shown it. */
  hidden?: boolean;
  /** How many cooks have added it. */
  adds?: number;
  shelf?: StoredShelf;
  /** See `trendAt`. */
  trend?: number;
  /** Cooks who opened it, each counted once a month. */
  views?: number;
  stars?: { sum: number; count: number };
  /** What "Top rated" goes by; absent until someone rates it. */
  rating?: number;
  /** When it was picked by hand. */
  featuredAt?: Date;
  /** See `tagUntagged`. */
  autoTagged?: boolean;
};

/** The tag every listed recipe has. */
export const ANY = "*";

/**
 * Where a shared recipe is found, written when it is shared or changed so that
 * listing reads an index. Recipes nobody may be shown have only a version.
 */
type StoredShelf = {
  v: number;
  /** When it was shared. */
  at?: Date;
  /** ANY and what it is, including names too few use yet to be shown. */
  tags?: string[];
  /** What a search finds it by: those of its title and tags again, as `inMain`. */
  words?: string[];
};

/** Older recipes shelved per request; the rest follow on the next. */
const SHELVES_PER_REQUEST = 200;

/**
 * Another site's recipe can't be shared. Someone else's from here can, once
 * it is changed: see `isChangedCopy`.
 */
export const SHAREABLE = {
  sourceUrl: { $exists: false },
  hidden: { $ne: true },
};

const UNTITLED = ["", "Untitled", "Untitled Recipe"];

export const recipesIn = (db: Db): Collection<RecipeDocument> =>
  db.collection<RecipeDocument>("recipes");

/** How a word is stored when it says what the recipe is. */
export const inMain = (word: string): string => `=${word}`;

type Word = { _id: string; recipes: number };

export const wordsIn = (db: Db): Collection<Word> =>
  db.collection("community_words");

/** A tag some shared recipe has, and how much attention those get. */
export type TagRecord = {
  _id: string;
  recipes: number;
  trend: number;
  /** The latest to look at one: see `raiseTrend`. */
  fans?: { by: string; at: Date }[];
  /** Shown to everyone: well known, or used by enough cooks. */
  isOpen?: boolean;
  /** See `startsOf`. */
  starts?: string[];
  /** Of a dish name, whichever way it is written. */
  key?: string;
  /** Until it is open: who used it, and what they put before it. */
  cooks?: string[];
  befores?: string[];
};

export const tagsIn = (db: Db): Collection<TagRecord> =>
  db.collection("community_tags");

const isListed = (recipe: RecipeDocument): boolean =>
  !recipe.sourceUrl &&
  !recipe.hidden &&
  !UNTITLED.includes((recipe.title ?? "").trim());

/** This many cooks must use a dish's name before it is a tag. */
const COOKS_TO_OPEN = 3;

const DUPLICATE_KEY = 11000;

/** The tag for a dish: spelled as the first cook to use it did. */
const tagOf = async (db: Db, { name, key }: DishName): Promise<string> => {
  const claim = (): Promise<TagRecord | null> =>
    tagsIn(db).findOneAndUpdate(
      { key },
      { $setOnInsert: { _id: name, recipes: 0, trend: 0, isOpen: false } },
      { upsert: true, returnDocument: "after", projection: { _id: 1 } },
    );
  try {
    return (await claim())?._id ?? name;
  } catch (error) {
    // Two at once: the other one made it.
    if (error instanceof MongoServerError && error.code === DUPLICATE_KEY) {
      const made = await tagsIn(db).findOne(
        { key },
        { projection: { _id: 1 } },
      );
      return made?._id ?? name;
    }
    throw error;
  }
};

/**
 * Counts a cook's use of a dish's name. A name of one word must also stand
 * alone or follow different words: "tatin" is only ever "tarte tatin".
 */
const useOf = ({ before, name }: DishName, cook: string) => {
  const withOne = (field: string, value: string) => ({
    $slice: [
      { $setUnion: [{ $ifNull: [`$${field}`, []] }, [{ $literal: value }]] },
      COOKS_TO_OPEN,
    ],
  });
  const enough = (field: string) => ({
    $gte: [{ $size: `$${field}` }, COOKS_TO_OPEN],
  });
  const isOneWord = !name.includes(" ");
  return [
    {
      $set: {
        cooks: withOne("cooks", cook),
        befores: withOne("befores", before ?? ""),
      },
    },
    {
      $set: {
        isOpen: {
          $or: [
            { $ifNull: ["$isOpen", false] },
            {
              $and: [
                enough("cooks"),
                ...(isOneWord
                  ? [{ $or: [enough("befores"), { $in: ["", "$befores"] }] }]
                  : []),
              ],
            },
          ],
        },
      },
    },
    {
      $set: {
        cooks: { $cond: ["$isOpen", "$$REMOVE", "$cooks"] },
        befores: { $cond: ["$isOpen", "$$REMOVE", "$befores"] },
      },
    },
  ];
};

/** Files a public recipe where Community finds it. */
export const shelve = async (db: Db, _id: ObjectId): Promise<void> => {
  const recipe = await recipesIn(db).findOne({ _id, isPublic: true });
  if (!recipe) {
    return;
  }
  const isShown = isListed(recipe);
  const { tags: known, dishes, words, mainWords } = shelfFor(recipe);
  const named = isShown
    ? await Promise.all(dishes.map((dish) => tagOf(db, dish)))
    : [];
  const tags: string[] = [...known, ...named];
  const at = recipe.publishedAt ?? recipe.createdAt;
  const trend = trendAt(at.getTime(), 1 + (recipe.adds ?? 0) * WORTH.add);
  const shelf: StoredShelf = isShown
    ? {
        v: SHELF_VERSION,
        at,
        tags: [ANY, ...tags],
        words: [...mainWords.map(inMain), ...words],
      }
    : { v: SHELF_VERSION };
  const before = await recipesIn(db).findOneAndUpdate(
    // Edited meanwhile: that save files it.
    {
      _id,
      isPublic: true,
      title: { $eq: recipe.title },
      data: { $eq: recipe.data },
    },
    { $set: { shelf }, $max: { adds: 0, trend } },
    { projection: { shelf: 1 } },
  );
  if (!before || !shelf.tags) {
    return;
  }
  const isNew = (known: string[] | undefined, one: string): boolean =>
    !known?.includes(one);
  const newWords = words.filter((word) => isNew(before.shelf?.words, word));
  await Promise.all([
    newWords.length > 0 &&
      wordsIn(db).bulkWrite(
        newWords.map((word) => ({
          updateOne: {
            filter: { _id: word },
            update: { $inc: { recipes: 1 } },
            upsert: true,
          },
        })),
        { ordered: false },
      ),
    tags.length > 0 &&
      tagsIn(db).bulkWrite(
        tags.map((tag, index) => ({
          updateOne: {
            filter: { _id: tag },
            update: {
              $inc: { recipes: isNew(before.shelf?.tags, tag) ? 1 : 0 },
              $setOnInsert: { trend: 0 },
              $set: {
                starts: startsOf(tag),
                ...(index < known.length && { isOpen: true }),
              },
            },
            upsert: true,
          },
        })),
        { ordered: false },
      ),
    named.length > 0 &&
      tagsIn(db).bulkWrite(
        named.map((tag, index) => ({
          updateOne: {
            filter: { _id: tag, isOpen: false },
            update: useOf(dishes[index], recipe.owner),
          },
        })),
        { ordered: false },
      ),
  ]);
};

let isEveryRecipeShelved = false;

/** Files recipes shared before this version of the shelves. */
export const shelveOlder = async (db: Db): Promise<void> => {
  if (isEveryRecipeShelved) {
    return;
  }
  const older = await recipesIn(db)
    .find(
      { isPublic: true, "shelf.v": { $ne: SHELF_VERSION } },
      { projection: { _id: 1 } },
    )
    .limit(SHELVES_PER_REQUEST)
    .toArray();
  await Promise.all(
    older.map(({ _id }) =>
      // One that can't be filed must not keep Community from everyone.
      shelve(db, _id).catch((error) =>
        console.error("Failed to file an older recipe:", error),
      ),
    ),
  );
  isEveryRecipeShelved = older.length < SHELVES_PER_REQUEST;
};
