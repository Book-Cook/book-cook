import type { Collection, Db, ObjectId } from "mongodb";

import { trendAt, WORTH } from "./trend";
import { SHELF_VERSION, shelfFor } from "../recipeReader";
import type { CommunityTag } from "../utils/communityTags";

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
  /** ANY and what it is. */
  tags?: (typeof ANY | CommunityTag)[];
  /** What a search finds it by: those of its title again, as `inTitle`. */
  words?: string[];
};

/** Older recipes shelved per request; the rest follow on the next. */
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

const UNTITLED = ["", "Untitled", "Untitled Recipe"];

export const recipesIn = (db: Db): Collection<RecipeDocument> =>
  db.collection<RecipeDocument>("recipes");

/** How a word is stored when it is in the title. */
export const inTitle = (word: string): string => `=${word}`;

type Word = { _id: string; recipes: number };

export const wordsIn = (db: Db): Collection<Word> =>
  db.collection("community_words");

/** A tag some shared recipe has, and how much attention those get. */
export type TagRecord = { _id: CommunityTag; recipes: number; trend: number };

export const tagsIn = (db: Db): Collection<TagRecord> =>
  db.collection("community_tags");

const isListed = (recipe: RecipeDocument): boolean =>
  !recipe.sourceUrl &&
  !recipe.copiedFrom &&
  !recipe.hidden &&
  !UNTITLED.includes((recipe.title ?? "").trim());

/** Files a public recipe where Community finds it. */
export const shelve = async (db: Db, _id: ObjectId): Promise<void> => {
  const recipe = await recipesIn(db).findOne({ _id, isPublic: true });
  if (!recipe) {
    return;
  }
  const { tags, words, titleWords } = shelfFor(recipe);
  const at = recipe.publishedAt ?? recipe.createdAt;
  const trend = trendAt(at.getTime(), 1 + (recipe.adds ?? 0) * WORTH.add);
  const shelf: StoredShelf = isListed(recipe)
    ? {
        v: SHELF_VERSION,
        at,
        tags: [ANY, ...tags],
        words: [...titleWords.map(inTitle), ...words],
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
        tags.map((tag) => ({
          updateOne: {
            filter: { _id: tag },
            update: {
              $inc: { recipes: isNew(before.shelf?.tags, tag) ? 1 : 0 },
              $max: { trend },
            },
            upsert: true,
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
  await Promise.all(older.map(({ _id }) => shelve(db, _id)));
  isEveryRecipeShelved = older.length < SHELVES_PER_REQUEST;
};
