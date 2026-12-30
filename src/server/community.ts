import { CopyObjectCommand } from "@aws-sdk/client-s3";
import type { Collection, Db, Filter, FindOptions } from "mongodb";
import { MongoServerError, ObjectId } from "mongodb";

import { r2, R2_BUCKET, R2_PUBLIC_URL } from "../lib/r2";
import { searchedWords, SHELF_VERSION, shelfFor } from "../recipeReader";
import {
  CATEGORIES,
  type Category,
  isNarrowing,
} from "../utils/communityCategories";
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
  /** How many cooks have added it. */
  adds?: number;
  shelf?: StoredShelf;
};

/**
 * Where a shared recipe is found, written when it is shared or changed so that
 * listing reads an index. Recipes nobody may be shown have only a version.
 */
type StoredShelf = {
  v: number;
  /** When it was shared. */
  at?: Date;
  /** ANY, its categories, and its words. */
  terms?: string[];
};

export type SharedRecipe = Pick<
  RecipeDocument,
  "title" | "emoji" | "imageURL" | "createdAt"
> & {
  _id: string;
  creatorName?: string;
  data?: string;
  /** The viewer's own recipe, or the copy they added. */
  inLibrary?: string;
};

const REPORTS_TO_HIDE = 3;
/** Older recipes shelved per request; the rest follow on the next. */
const SHELVES_PER_REQUEST = 200;
/** The term every listed recipe has. */
const ANY = "*";
const MAX_SEARCHED_WORDS = 5;
/** Stored words that one typed word may stand for: "tom" is also "tomato". */
const MEANINGS_PER_WORD = 6;
/** Better no answer than one search holding up everyone's. */
const MAX_LIST_MS = 5000;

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

type Word = { _id: string; recipes: number };

const wordsIn = (db: Db): Collection<Word> => db.collection("community_words");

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
  const { categories, words } = shelfFor(recipe);
  const shelf: StoredShelf = isListed(recipe)
    ? {
        v: SHELF_VERSION,
        at: recipe.publishedAt ?? recipe.createdAt,
        terms: [ANY, ...categories, ...words],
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
    { $set: { shelf }, $max: { adds: 0 } },
    { projection: { "shelf.terms": 1 } },
  );
  if (!before || !shelf.terms) {
    return;
  }
  const known = new Set(before.shelf?.terms);
  const added = words.filter((word) => !known.has(word));
  if (added.length > 0) {
    await wordsIn(db).bulkWrite(
      added.map((word) => ({
        updateOne: {
          filter: { _id: word },
          update: { $inc: { recipes: 1 } },
          upsert: true,
        },
      })),
      { ordered: false },
    );
  }
};

let isEveryRecipeShelved = false;

/** Files recipes shared before this version of the shelves. */
const shelveOlder = async (db: Db): Promise<void> => {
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

/** The stored words each typed word may mean; the rarest typed word first. */
const meaningsOf = async (db: Db, search: string): Promise<string[][]> => {
  const meanings = await Promise.all(
    searchedWords(search)
      .slice(0, MAX_SEARCHED_WORDS)
      .map(async (starts) => {
        const found = await wordsIn(db)
          // Letters and digits only, so safe in a pattern.
          .find({
            $or: starts.map((start) => ({ _id: new RegExp(`^${start}`) })),
          })
          .sort({ recipes: -1 })
          .limit(MEANINGS_PER_WORD)
          .toArray();
        return {
          terms: [...new Set([...starts, ...found.map(({ _id }) => _id)])],
          recipes: found.reduce((sum, { recipes }) => sum + recipes, 0),
        };
      }),
  );
  return meanings
    .sort((a, b) => a.recipes - b.recipes)
    .map(({ terms }) => terms);
};

/** A row on the front page. */
export type ShelfName = "Popular" | "New" | Category;

const SORT_FIELDS = { popular: "adds", new: "shelf.at" } as const;
export type CommunitySort = keyof typeof SORT_FIELDS;

type Cursor = { value: number; id: ObjectId };

const cursorOf = (recipe: RecipeDocument, sort: CommunitySort): string =>
  `${sort === "new" ? Number(recipe.shelf?.at) : (recipe.adds ?? 0)}_${recipe._id.toString()}`;

export const readCursor = (cursor: string): Cursor | undefined => {
  const [, value, id] = /^(\d{1,15})_([a-f\d]{24})$/.exec(cursor) ?? [];
  return id ? { value: Number(value), id: new ObjectId(id) } : undefined;
};

/** Picks up right after the cursor, however far in, by reading the index. */
const pageAfter = async (
  db: Db,
  query: Filter<RecipeDocument>,
  sort: CommunitySort,
  after: Cursor | undefined,
  limit: number,
): Promise<RecipeDocument[]> => {
  const field = SORT_FIELDS[sort];
  const options: FindOptions = {
    projection: { data: 0, tags: 0, "shelf.terms": 0 },
    sort: { [field]: -1, _id: -1 },
    maxTimeMS: MAX_LIST_MS,
  };
  const read = (from: Filter<RecipeDocument>, count: number) =>
    recipesIn(db)
      .find({ $and: [query, from] }, { ...options, limit: count })
      .toArray();
  if (!after) {
    return read({}, limit);
  }
  const value = sort === "new" ? new Date(after.value) : after.value;
  const level = await read({ [field]: value, _id: { $lt: after.id } }, limit);
  const rest = limit - level.length;
  return rest > 0
    ? [...level, ...(await read({ [field]: { $lt: value } }, rest))]
    : level;
};

/** What this viewer may be shown. */
const visibleTo = async (
  db: Db,
  viewer: string,
): Promise<Filter<RecipeDocument>> => {
  const reported = await reportedBy(db, viewer);
  return {
    isPublic: true,
    hidden: { $ne: true },
    "shelf.at": { $exists: true },
    ...(reported.length > 0 && { _id: { $nin: reported } }),
  };
};

const having = (terms: string[]): Filter<RecipeDocument> => ({
  "shelf.terms": terms.length === 1 ? terms[0] : { $in: terms },
});

/** As the viewer sees them, with those already in their library marked. */
const shownTo = async (
  db: Db,
  viewer: string,
  recipes: RecipeDocument[],
): Promise<SharedRecipe[]> => {
  const [names, copies] = await Promise.all([
    namesOf(
      db,
      recipes.map(({ owner }) => owner),
    ),
    recipesIn(db)
      .find(
        {
          owner: viewer,
          "copiedFrom.id": { $in: recipes.map(({ _id }) => _id.toString()) },
        },
        { projection: { "copiedFrom.id": 1 } },
      )
      .toArray(),
  ]);
  const copyIds = new Map(
    copies.map(({ _id, copiedFrom }) => [copiedFrom?.id, _id.toString()]),
  );
  return recipes.map((recipe) => {
    const id = recipe._id.toString();
    return {
      ...asShared(recipe, names),
      inLibrary: recipe.owner === viewer ? id : copyIds.get(id),
    };
  });
};

export const listCommunity = async (
  db: Db,
  viewer: string,
  {
    search,
    categories,
    sort,
    after,
    limit,
  }: {
    search: string;
    /** Recipes must be in all of them. */
    categories: Category[];
    sort: CommunitySort;
    after?: Cursor;
    limit: number;
  },
) => {
  await shelveOlder(db);
  const [visible, meanings] = await Promise.all([
    visibleTo(db, viewer),
    meaningsOf(db, search),
  ]);
  const [first = [ANY], ...others] = [
    ...meanings,
    ...categories.map((category) => [category]),
  ];
  // Only words like "the" were typed.
  const isUnsearchable = search !== "" && meanings.length === 0;
  const found = isUnsearchable
    ? []
    : await pageAfter(
        db,
        {
          ...visible,
          ...having(first),
          // Checked on what the first finds. Written plainly, each would be
          // tried as the way in, which takes seconds once there are many.
          ...(others.length > 0 && {
            $expr: {
              $and: others.map((terms) => ({
                $gt: [
                  { $size: { $setIntersection: ["$shelf.terms", terms] } },
                  0,
                ],
              })),
            },
          }),
        },
        sort,
        after,
        limit + 1,
      );
  const shown = found.slice(0, limit);
  return {
    recipes: await shownTo(db, viewer, shown),
    next: found.length > limit ? cursorOf(shown[limit - 1], sort) : undefined,
  };
};

const SHELF_LENGTH = 12;
/** Fewer look unfinished in a row. */
const SHELF_MIN = 4;
/** With no more than this many recipes, they are all shown together. */
const FEW_RECIPES = 24;
/** Enough to fill a shelf after leaving out what is on those above. */
const SHELF_CANDIDATES = 36;

/** The front page: a short row of each kind, no recipe in two of them. */
export const readFrontPage = async (db: Db, viewer: string) => {
  await shelveOlder(db);
  const visible = await visibleTo(db, viewer);
  const read = (term: string, sort: CommunitySort, limit: number) =>
    pageAfter(db, { ...visible, ...having([term]) }, sort, undefined, limit);
  const [popular, newest, ...byCategory] = await Promise.all([
    read(ANY, "popular", SHELF_CANDIDATES),
    read(ANY, "new", SHELF_CANDIDATES),
    ...CATEGORIES.map((category) =>
      read(category, "popular", isNarrowing(category) ? 1 : SHELF_CANDIDATES),
    ),
  ]);
  const categories = CATEGORIES.filter((_, index) => byCategory[index].length);
  if (popular.length <= FEW_RECIPES) {
    return {
      shelves: [
        {
          name: "Popular" as const,
          recipes: await shownTo(db, viewer, popular),
        },
      ],
      categories,
    };
  }

  const placed = new Set<string>();
  const shelves = [
    { name: "Popular" as ShelfName, found: popular },
    { name: "New" as ShelfName, found: newest },
    ...CATEGORIES.map((name, index) => ({
      name,
      found: byCategory[index],
    })),
  ].flatMap(({ name, found }) => {
    const recipes = found
      .filter(({ _id }) => !placed.has(_id.toString()))
      .slice(0, SHELF_LENGTH);
    if (recipes.length < SHELF_MIN) {
      return [];
    }
    recipes.forEach(({ _id }) => placed.add(_id.toString()));
    return [{ name, recipes }];
  });
  const shown = await shownTo(
    db,
    viewer,
    shelves.flatMap(({ recipes }) => recipes),
  );
  let start = 0;
  return {
    shelves: shelves.map(({ name, recipes }) => ({
      name,
      recipes: shown.slice(start, (start += recipes.length)),
    })),
    categories,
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
    await recipesIn(db).updateOne({ _id: recipe._id }, { $inc: { adds: 1 } });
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
      { $set: { hidden: true }, $unset: { shelf: "" } },
    );
  }
};
