import { CopyObjectCommand } from "@aws-sdk/client-s3";
import type { Db, Filter, FindOptions } from "mongodb";
import { MongoServerError, ObjectId } from "mongodb";

import {
  ANY,
  inTitle,
  type RecipeDocument,
  recipesIn,
  shelveOlder,
  tagsIn,
  wordsIn,
} from "./shelves";
import { raiseTrend, starsBy } from "./signals";
import { WORTH } from "./trend";
import { r2, R2_BUCKET, R2_PUBLIC_URL } from "../lib/r2";
import { searchedWords } from "../recipeReader";
import { groupOf, isTagName, mainTags } from "../utils/communityTags";
import { withDishEmoji } from "../utils/recipeEmoji";

import { randomUUID } from "node:crypto";

/** Someone who shares recipes, as strangers see them. */
export type Cook = { id: string; name: string };

export type SharedRecipe = Pick<
  RecipeDocument,
  "title" | "emoji" | "imageURL" | "createdAt"
> & {
  _id: string;
  tags: string[];
  creatorName?: string;
  cook?: Cook;
  stars?: { average: number; count: number };
  /** The viewer's own recipe, or the copy they added. */
  inLibrary?: string;
};

const REPORTS_TO_HIDE = 3;
const MAX_SEARCHED_WORDS = 5;
/** Stored words that one typed word may stand for: "tom" is also "tomato". */
const MEANINGS_PER_WORD = 6;
/** Better no answer than one search holding up everyone's. */
const MAX_LIST_MS = 5000;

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

/** Which of these recipes' tags everyone may see. */
const openTagsOf = async (
  db: Db,
  recipes: RecipeDocument[],
): Promise<Set<string>> => {
  const tags = [...new Set(recipes.flatMap(({ shelf }) => shelf?.tags ?? []))];
  const open = await tagsIn(db)
    .find({ _id: { $in: tags }, isOpen: true }, { projection: { _id: 1 } })
    .toArray();
  return new Set(open.map(({ _id }) => _id));
};

/** Only what a stranger may see: none of the cook's own tags. */
const asShared = (
  recipe: RecipeDocument,
  names: Map<string, string>,
  openTags: Set<string>,
): SharedRecipe => {
  const { _id, title, emoji, imageURL, createdAt, publishedAt, stars } =
    withDishEmoji(recipe);
  // Recipes made public before names were shown were not shared with one.
  const name = publishedAt && names.get(recipe.owner);
  return {
    _id: _id.toString(),
    title,
    emoji,
    imageURL,
    createdAt: publishedAt ?? createdAt,
    tags: (recipe.shelf?.tags ?? []).filter((tag) => openTags.has(tag)),
    ...(name && { creatorName: name, cook: { id: recipe.owner, name } }),
    ...(stars &&
      stars.count > 0 && {
        stars: { average: stars.sum / stars.count, count: stars.count },
      }),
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

const SORT_FIELDS = {
  trending: "trend",
  top: "rating",
  new: "shelf.at",
} as const;
export type CommunitySort = keyof typeof SORT_FIELDS;

type SortField = (typeof SORT_FIELDS)[CommunitySort] | "adds" | "featuredAt";
const DATES: SortField[] = ["shelf.at", "featuredAt"];

/** Where a page starts. `isLater`: among those a search puts second. */
type Cursor = { value: number; id: ObjectId; isLater: boolean };

const cursorOf = (
  recipe: RecipeDocument,
  field: SortField,
  isLater: boolean,
): string => {
  const value = {
    trend: recipe.trend,
    rating: recipe.rating,
    adds: recipe.adds,
    "shelf.at": Number(recipe.shelf?.at),
    featuredAt: Number(recipe.featuredAt),
  }[field];
  return `${isLater ? "l" : ""}${value ?? 0}_${recipe._id.toString()}`;
};

export const readCursor = (cursor: string): Cursor | undefined => {
  const [, later, value, id] =
    /^(l?)(\d{1,15})_([a-f\d]{24})$/.exec(cursor) ?? [];
  return id
    ? { value: Number(value), id: new ObjectId(id), isLater: later !== "" }
    : undefined;
};

/** Picks up right after the cursor, however far in, by reading the index. */
const pageAfter = async (
  db: Db,
  query: Filter<RecipeDocument>,
  field: SortField,
  after: Cursor | undefined,
  limit: number,
): Promise<RecipeDocument[]> => {
  const options: FindOptions = {
    projection: { data: 0, tags: 0, "shelf.words": 0 },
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
  const value = DATES.includes(field) ? new Date(after.value) : after.value;
  const level = await read({ [field]: value, _id: { $lt: after.id } }, limit);
  const rest = limit - level.length;
  return rest > 0
    ? [...level, ...(await read({ [field]: { $lt: value } }, rest))]
    : level;
};

/** What this viewer may be shown. */
export const visibleTo = async (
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

/** As the viewer sees them, with those already in their library marked. */
const shownTo = async (
  db: Db,
  viewer: string,
  recipes: RecipeDocument[],
): Promise<SharedRecipe[]> => {
  const [names, openTags, copies] = await Promise.all([
    namesOf(
      db,
      recipes.map(({ owner }) => owner),
    ),
    openTagsOf(db, recipes),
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
      ...asShared(recipe, names, openTags),
      inLibrary: recipe.owner === viewer ? id : copyIds.get(id),
    };
  });
};

/** Has at least one of these. Unlisted recipes have no such list at all. */
const oneOf = (field: string, terms: string[]) => ({
  $gt: [
    {
      $size: {
        $setIntersection: [{ $ifNull: [`$${field}`, []] }, terms],
      },
    },
    0,
  ],
});

/**
 * Reads by the first, the rarest, and checks the others on what that finds.
 * Written plainly, each would be tried as the way in, which takes seconds once
 * there are many.
 */
const havingAll = (
  field: "shelf.words" | "shelf.tags",
  [first, ...others]: string[][],
  checks: object[] = [],
): Filter<RecipeDocument> => {
  const checked = [...others.map((terms) => oneOf(field, terms)), ...checks];
  return {
    [field]: first.length === 1 ? first[0] : { $in: first },
    ...(checked.length > 0 && { $expr: { $and: checked } }),
  };
};

type Page = { found: RecipeDocument[]; field: SortField; isLater: boolean };

/** What is named so first, then what only has it among its ingredients. */
const searchPage = async (
  db: Db,
  visible: Filter<RecipeDocument>,
  search: string,
  tags: string[],
  after: Cursor | undefined,
  limit: number,
): Promise<Page & { firstCount: number }> => {
  const meanings = await meaningsOf(db, search);
  // Only words like "the" were typed.
  if (meanings.length === 0) {
    return { found: [], field: "adds", isLater: false, firstCount: 0 };
  }
  const named = meanings.map((terms) => terms.map(inTitle));
  const tagged = tags.map((tag) => oneOf("shelf.tags", [tag]));
  const first = after?.isLater
    ? []
    : await pageAfter(
        db,
        { ...visible, ...havingAll("shelf.words", named, tagged) },
        "adds",
        after,
        limit,
      );
  const rest = limit - first.length;
  const later =
    rest > 0
      ? await pageAfter(
          db,
          {
            ...visible,
            ...havingAll("shelf.words", meanings, [
              ...tagged,
              {
                $not: [
                  { $and: named.map((terms) => oneOf("shelf.words", terms)) },
                ],
              },
            ]),
          },
          "adds",
          after?.isLater ? after : undefined,
          rest,
        )
      : [];
  return {
    found: [...first, ...later],
    field: "adds",
    isLater: later.length > 0,
    firstCount: first.length,
  };
};

/** Whose, or which, recipes a list is of; all of them unless given. */
export type CommunitySource = "following" | "picks";

/** The latest ones followed; reading more at once would be slow. */
const FOLLOWS_READ = 200;

export const followedBy = async (db: Db, userId: string): Promise<string[]> =>
  db
    .collection<{ userId: string; cook: string }>("follows")
    .find({ userId }, { projection: { cook: 1 } })
    .sort({ _id: -1 })
    .limit(FOLLOWS_READ)
    .map(({ cook }) => cook)
    .toArray();

/** Shared under the cook's name. */
const by = (cooks: string[]): Filter<RecipeDocument> => ({
  owner: { $in: cooks },
  publishedAt: { $exists: true },
});

const PICKED: Filter<RecipeDocument> = { featuredAt: { $exists: true } };

const rated = (sort: CommunitySort): Filter<RecipeDocument> =>
  sort === "top" ? { rating: { $gt: 0 } } : {};

export const listCommunity = async (
  db: Db,
  viewer: string,
  {
    search,
    tags,
    sort,
    from,
    cook,
    after,
    limit,
  }: {
    search: string;
    /** Recipes must have all of them. */
    tags: string[];
    sort: CommunitySort;
    from?: CommunitySource;
    cook?: string;
    after?: Cursor;
    limit: number;
  },
) => {
  await shelveOlder(db);
  const visible = await visibleTo(db, viewer);
  const read = async (
    count: number,
  ): Promise<Page & { firstCount: number }> => {
    if (search) {
      return searchPage(db, visible, search, tags, after, count);
    }
    const page = async (query: Filter<RecipeDocument>, field: SortField) => ({
      found: await pageAfter(db, { ...visible, ...query }, field, after, count),
      field,
      isLater: false,
      firstCount: count,
    });
    if (cook ?? from === "following") {
      const cooks = cook ? [cook] : await followedBy(db, viewer);
      return page(by(cooks), "shelf.at");
    }
    if (from === "picks") {
      return page(PICKED, "featuredAt");
    }
    const sizes = new Map(
      tags.length > 1
        ? await tagsIn(db)
            .find({ _id: { $in: tags } })
            .map(({ _id, recipes }): [string, number] => [_id, recipes])
            .toArray()
        : [],
    );
    const rarestFirst = tags.toSorted(
      (a, b) => (sizes.get(a) ?? 0) - (sizes.get(b) ?? 0),
    );
    return page(
      {
        ...rated(sort),
        ...havingAll(
          "shelf.tags",
          tags.length > 0 ? rarestFirst.map((tag) => [tag]) : [[ANY]],
        ),
      },
      SORT_FIELDS[sort],
    );
  };
  const { found, field, firstCount } = await read(limit + 1);
  const shown = found.slice(0, limit);
  return {
    recipes: await shownTo(db, viewer, shown),
    next:
      found.length > limit
        ? cursorOf(
            shown[limit - 1],
            field,
            (after?.isLater ?? false) || limit > firstCount,
          )
        : undefined,
  };
};

/** Of these tags, those with a recipe in them now. */
const usedOf = async (db: Db, tags: string[]): Promise<string[]> => {
  const used = await Promise.all(
    tags.map((tag) =>
      recipesIn(db).findOne(
        { "shelf.at": { $exists: true }, "shelf.tags": tag },
        { projection: { _id: 1 } },
      ),
    ),
  );
  return tags.filter((_tag, index) => used[index]);
};

const TAGS_FRESH_MS = 60 * 1000;
/** Enough to choose the trending ones from, however many there are. */
const TAGS_READ = 80;
let tagsRead: { at: number; tags: Promise<string[]> } | undefined;

/** The most looked at tags; a minute old at most. */
const topTags = (db: Db): Promise<string[]> => {
  if (!tagsRead || Date.now() - tagsRead.at > TAGS_FRESH_MS) {
    const tags = tagsIn(db)
      .find({ isOpen: true }, { projection: { _id: 1 } })
      .sort({ trend: -1 })
      .limit(TAGS_READ)
      .map(({ _id }) => _id)
      .toArray()
      .then((read) => usedOf(db, read));
    tagsRead = { at: Date.now(), tags };
    tags.catch(() => (tagsRead = undefined));
  }
  return tagsRead.tags;
};

const TAGS_FOUND = 8;
/** Read before the plainest are chosen. */
const MATCHES_READ = 60;

/**
 * Tags with a word that starts with what is typed: "lasagne" before "garlic
 * lasagne", then the liveliest.
 */
export const findTags = async (db: Db, typed: string): Promise<string[]> => {
  const start = typed
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
  if (!start || !isTagName(start)) {
    return [];
  }
  const found = await tagsIn(db)
    // Letters, digits, spaces, ' and - only, so safe in a pattern.
    .find(
      { isOpen: true, _id: new RegExp(`(?:^| )${start}`) },
      { projection: { _id: 1 }, maxTimeMS: MAX_LIST_MS },
    )
    .sort({ trend: -1 })
    .limit(MATCHES_READ)
    .map(({ _id }) => _id)
    .toArray();
  const extra = (tag: string): number =>
    tag.split(" ").length + (tag.startsWith(start) ? 0 : 1);
  return usedOf(
    db,
    found.sort((a, b) => extra(a) - extra(b)).slice(0, TAGS_FOUND),
  );
};

const TRENDING_TAGS = 12;
/** So that they are not all cuisines. */
const TRENDING_PER_GROUP = 3;

const trendingOf = (tags: string[]): string[] => {
  const counts = new Map<string, number>();
  return tags
    .filter((tag) => {
      const count = (counts.get(groupOf(tag)) ?? 0) + 1;
      counts.set(groupOf(tag), count);
      return count <= TRENDING_PER_GROUP;
    })
    .slice(0, TRENDING_TAGS);
};

/** The kinds worth a row of their own: "quick" says little about a dish. */
const TAG_SHELVES = 3;
const SHELF_GROUPS = ["Cuisines", "Dishes", "Ingredients"];

const SHELF_LENGTH = 15;
/** Enough to fill a shelf after leaving out what is on those above. */
const SHELF_CANDIDATES = 45;
const COOKS_SHOWN = 12;
/** How many of the best take turns as the recipe of the day. */
const DAILY_CHOICES = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** A row on the front page. */
export type ShelfName =
  "following" | "trending" | "picks" | "top" | "new" | (string & {});

/** The front page: one recipe large, then short rows, none of it repeated. */
export const readFrontPage = async (db: Db, viewer: string) => {
  await shelveOlder(db);
  const [visible, tags, followed] = await Promise.all([
    visibleTo(db, viewer),
    topTags(db),
    followedBy(db, viewer),
  ]);
  const trendingTags = trendingOf(tags);
  // One of each kind of row, such as a cuisine, a dish and an ingredient.
  const shelfTags = SHELF_GROUPS.flatMap(
    (group) => tags.find((tag) => groupOf(tag) === group) ?? [],
  ).slice(0, TAG_SHELVES);
  const read = (query: Filter<RecipeDocument>, field: SortField) =>
    pageAfter(db, { ...visible, ...query }, field, undefined, SHELF_CANDIDATES);
  const [following, trending, picks, top, newest, ...byTag] = await Promise.all(
    [
      followed.length > 0 ? read(by(followed), "shelf.at") : [],
      read({ "shelf.tags": ANY }, "trend"),
      read(PICKED, "featuredAt"),
      read({ "shelf.tags": ANY, ...rated("top") }, "rating"),
      read({ "shelf.tags": ANY }, "shelf.at"),
      ...shelfTags.map((tag) => read({ "shelf.tags": tag }, "trend")),
    ],
  );

  const best = [...top, ...trending]
    .filter(({ imageURL }) => imageURL)
    .slice(0, DAILY_CHOICES);
  const hero = picks.length
    ? picks[0]
    : best.at(Math.floor(Date.now() / DAY_MS) % Math.max(1, best.length));

  const placed = new Set<string>(hero && [hero._id.toString()]);
  const rows: { name: ShelfName; found: RecipeDocument[] }[] = [
    { name: "following", found: following },
    { name: "trending", found: trending },
    { name: "picks", found: picks },
    { name: "top", found: top },
    { name: "new", found: newest },
    ...shelfTags.map((name, index) => ({ name, found: byTag[index] })),
  ];
  const shelves = rows.flatMap(({ name, found }) => {
    // Those with a photo lead the row.
    const recipes = found
      .filter(({ _id }) => !placed.has(_id.toString()))
      .sort((a, b) => Number(!a.imageURL) - Number(!b.imageURL))
      .slice(0, SHELF_LENGTH);
    recipes.forEach(({ _id }) => placed.add(_id.toString()));
    return recipes.length > 0 ? [{ name, recipes }] : [];
  });

  // Whoever made what is doing well.
  const cooks = [
    ...new Set(
      [...top, ...trending]
        .filter(({ publishedAt }) => publishedAt)
        .map(({ owner }) => owner),
    ),
  ]
    .filter((owner) => owner !== viewer && !followed.includes(owner))
    .slice(0, COOKS_SHOWN);

  const [shown, names] = await Promise.all([
    shownTo(db, viewer, [
      ...(hero ? [hero] : []),
      ...shelves.flatMap(({ recipes }) => recipes),
    ]),
    namesOf(db, cooks),
  ]);
  let start = hero ? 1 : 0;
  return {
    hero: hero && { ...shown[0], isPicked: picks.length > 0 },
    shelves: shelves.map(({ name, recipes }) => ({
      name,
      recipes: shown.slice(start, (start += recipes.length)),
    })),
    trendingTags,
    cooks: cooks.flatMap((id): Cook[] => {
      const name = names.get(id);
      return name ? [{ id, name }] : [];
    }),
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
    { projection: { tags: 1 } },
  );

export const readShared = async (db: Db, id: string, viewer?: string) => {
  const recipe = await findShared(db, id);
  if (!recipe) {
    return null;
  }
  const [names, openTags, copy, myStars, follow] = await Promise.all([
    namesOf(db, [recipe.owner]),
    openTagsOf(db, [recipe]),
    viewer ? copyOf(db, viewer, id) : null,
    viewer ? starsBy(db, recipe._id, viewer) : undefined,
    viewer
      ? db.collection("follows").findOne({ userId: viewer, cook: recipe.owner })
      : null,
  ]);
  const isOwn = viewer !== undefined && recipe.owner === viewer;
  return {
    ...asShared(recipe, names, openTags),
    data: recipe.data ?? "",
    /** The viewer's own recipe, or the copy they added. */
    inLibrary: isOwn ? id : copy?._id.toString(),
    isOwn,
    views: recipe.views ?? 0,
    adds: recipe.adds ?? 0,
    myStars,
    isFollowing: follow !== null,
    isFeatured: recipe.featuredAt !== undefined,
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

/** The copy's id, and its tags. */
type Added = { recipeId: string; tags: string[] };

/** Puts a copy in the cook's library, once; it is theirs to change. */
export const addShared = async (
  db: Db,
  id: string,
  owner: string,
): Promise<Added | null> => {
  const recipe = await findShared(db, id);
  if (!recipe) {
    return null;
  }
  if (recipe.owner === owner) {
    return { recipeId: id, tags: recipe.tags };
  }
  const existing = await copyOf(db, owner, id);
  if (existing) {
    return { recipeId: existing._id.toString(), tags: existing.tags };
  }
  const [names, openTags] = await Promise.all([
    namesOf(db, [recipe.owner]),
    openTagsOf(db, [recipe]),
  ]);
  const shared = asShared(recipe, names, openTags);
  const { creatorName } = shared;
  // So it can be found in the library without being filed by hand.
  const tags = mainTags(shared.tags);
  try {
    const { insertedId } = await recipesIn(db).insertOne({
      _id: new ObjectId(),
      owner,
      isPublic: false,
      title: recipe.title,
      data: recipe.data,
      tags,
      autoTagged: true,
      createdAt: new Date(),
      emoji: recipe.emoji,
      imageURL: recipe.imageURL ? await copyPhoto(recipe.imageURL, owner) : "",
      ...(recipe.sourceUrl && { sourceUrl: recipe.sourceUrl }),
      copiedFrom: { id, ...(creatorName && { name: creatorName }) },
    });
    await raiseTrend(db, recipe, WORTH.add, { adds: 1 });
    return { recipeId: insertedId.toString(), tags };
  } catch (error) {
    // Two taps at once: the other one made it.
    if (error instanceof MongoServerError && error.code === 11000) {
      const made = await copyOf(db, owner, id);
      return made && { recipeId: made._id.toString(), tags: made.tags };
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
