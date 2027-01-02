import { CopyObjectCommand } from "@aws-sdk/client-s3";
import type { Db, Filter, FindOptions } from "mongodb";
import { MongoServerError, ObjectId } from "mongodb";

import { creditsOf, wordingOf } from "./forks";
import { namesOf } from "./names";
import {
  ANY,
  inMain,
  type RecipeDocument,
  recipesIn,
  shelveOlder,
  type TagRecord,
  tagsIn,
  wordsIn,
} from "./shelves";
import { raiseTrend, ratingBy } from "./signals";
import { plainName, START_LENGTH } from "./tagStarts";
import { likesToday, luckOf, type Taste, TASTE_GROUPS, tasteOf } from "./taste";
import { FAN_FOR_MS, FANS_TO_TREND, trendAt, WORTH } from "./trend";
import { r2, R2_BUCKET, R2_PUBLIC_URL } from "../lib/r2";
import { searchedWords } from "../recipeReader";
import { groupOf, mainTags } from "../utils/communityTags";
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
  views: number;
  /** Someone's version of another recipe. */
  isFork?: boolean;
  /** The viewer's own recipe, or the copy they added. */
  inLibrary?: string;
};

const REPORTS_TO_HIDE = 3;
const MAX_SEARCHED_WORDS = 5;
/** Stored words that one typed word may stand for: "tom" is also "tomato". */
const MEANINGS_PER_WORD = 6;
/** Better no answer than one search holding up everyone's. */
const MAX_LIST_MS = 5000;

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
  const { _id, title, emoji, imageURL, createdAt, publishedAt, stars, views } =
    withDishEmoji(recipe);
  // Recipes made public before names were shown were not shared with one.
  const { isPublic } = recipe;
  const name = (publishedAt ?? !isPublic) && names.get(recipe.owner);
  return {
    _id: _id.toString(),
    title,
    emoji,
    imageURL,
    createdAt: publishedAt ?? createdAt,
    tags: (recipe.shelf?.tags ?? []).filter((tag) => openTags.has(tag)),
    views: views ?? 0,
    ...(recipe.copiedFrom && { isFork: true }),
    ...(name && {
      creatorName: name,
      ...(isPublic && { cook: { id: recipe.owner, name } }),
    }),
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

/**
 * What a search is ordered by. Not by trend, which every view changes: keeping
 * that in order under each of a recipe's words would cost too much.
 */
const SEARCH_FIELDS = { ...SORT_FIELDS, trending: "adds" } as const;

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

/** Who a visitor without an account is: nobody has this id. */
export const VISITOR = "";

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

const rated = (sort: CommunitySort): Filter<RecipeDocument> =>
  sort === "top" ? { rating: { $gt: 0 } } : {};

type Page = { found: RecipeDocument[]; field: SortField; isLater: boolean };

/** What is named so first, then what only has it among its ingredients. */
const searchPage = async (
  db: Db,
  visible: Filter<RecipeDocument>,
  search: string,
  tags: string[],
  sort: CommunitySort,
  after: Cursor | undefined,
  limit: number,
): Promise<Page & { firstCount: number }> => {
  const field = SEARCH_FIELDS[sort];
  const meanings = await meaningsOf(db, search);
  // Only words like "the" were typed.
  if (meanings.length === 0) {
    return { found: [], field, isLater: false, firstCount: 0 };
  }
  const named = meanings.map((terms) => terms.map(inMain));
  const tagged = tags.map((tag) => oneOf("shelf.tags", [tag]));
  const first = after?.isLater
    ? []
    : await pageAfter(
        db,
        {
          ...visible,
          ...rated(sort),
          ...havingAll("shelf.words", named, tagged),
        },
        field,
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
            ...rated(sort),
            ...havingAll("shelf.words", meanings, [
              ...tagged,
              {
                $not: [
                  { $and: named.map((terms) => oneOf("shelf.words", terms)) },
                ],
              },
            ]),
          },
          field,
          after?.isLater ? after : undefined,
          rest,
        )
      : [];
  return {
    found: [...first, ...later],
    field,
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

/** One or many of it. */
const spellingsOf = (name: string): string[] => [
  ...new Set([name, name.replace(/s$/, ""), `${name}s`]),
];

/** The tag meant by typing its name, so that each has only one page. */
const tagCalled = async (
  db: Db,
  typed: string,
): Promise<string | undefined> => {
  const name = plainName(typed);
  if (name.length < 2) {
    return undefined;
  }
  const names = spellingsOf(name);
  const called = await tagsIn(db)
    .find({ _id: { $in: names }, isOpen: true }, { projection: { _id: 1 } })
    .map(({ _id }) => _id)
    .toArray();
  const used = await usedOf(db, called);
  return names.find((one) => used.includes(one));
};

/** How many recipes each of these tags has had. */
const sizesOf = async (db: Db, tags: string[]): Promise<Map<string, number>> =>
  new Map(
    tags.length > 0
      ? await tagsIn(db)
          .find({ _id: { $in: tags } }, { projection: { recipes: 1 } })
          .map(({ _id, recipes }): [string, number] => [_id, recipes])
          .toArray()
      : [],
  );

const rarestFirst = (tags: string[], sizes: Map<string, number>): string[] =>
  tags.toSorted((a, b) => (sizes.get(a) ?? 0) - (sizes.get(b) ?? 0));

export const listCommunity = async (
  db: Db,
  viewer: string = VISITOR,
  {
    search: typed,
    tags: chosen,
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
  const [visible, tag] = await Promise.all([
    visibleTo(db, viewer),
    tagCalled(db, typed),
  ]);
  const search = tag ? "" : typed;
  const tags = tag ? [...new Set([...chosen, tag])] : chosen;
  const read = async (
    count: number,
  ): Promise<Page & { firstCount: number }> => {
    if (search) {
      return searchPage(db, visible, search, tags, sort, after, count);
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
    const sizes = await sizesOf(db, tags.length > 1 ? tags : []);
    return page(
      {
        ...rated(sort),
        ...havingAll(
          "shelf.tags",
          tags.length > 0
            ? rarestFirst(tags, sizes).map((one) => [one])
            : [[ANY]],
        ),
      },
      SORT_FIELDS[sort],
    );
  };
  const { found, field, firstCount } = await read(limit + 1);
  const shown = found.slice(0, limit);
  return {
    recipes: await shownTo(db, viewer, shown),
    ...(tag && { tag }),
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
type TopTags = { trending: string[]; common: string[] };
let tagsRead: { at: number; tags: Promise<TopTags> } | undefined;

/**
 * The tags several people looked at lately, then those on the most recipes; a
 * minute old at most.
 */
const topTags = (db: Db): Promise<TopTags> => {
  if (!tagsRead || Date.now() - tagsRead.at > TAGS_FRESH_MS) {
    const read = async (query: Filter<TagRecord>, by: "trend" | "recipes") => {
      const found = await tagsIn(db)
        .find({ isOpen: true, ...query }, { projection: { _id: 1 } })
        .sort({ [by]: -1 })
        .limit(TAGS_READ)
        .toArray();
      return usedOf(
        db,
        found.map(({ _id }) => _id),
      );
    };
    const lately = {
      trend: { $gte: trendAt(Date.now() - FAN_FOR_MS) },
      [`fans.${FANS_TO_TREND - 1}`]: { $exists: true },
    };
    const tags = Promise.all([read(lately, "trend"), read({}, "recipes")]).then(
      ([trending, all]) => ({
        trending,
        common: all
          .filter((tag) => !trending.includes(tag))
          .slice(0, TAGS_READ - trending.length),
      }),
    );
    tagsRead = { at: Date.now(), tags };
    tags.catch(() => (tagsRead = undefined));
  }
  return tagsRead.tags;
};

const TAGS_FOUND = 20;
/** Read before those that lead somewhere are chosen. */
const MATCHES_READ = 40;
/** Not found by then, two tags are as good as never together. */
const MAX_CHECK_MS = 300;

/** What a list was already asked to have. */
type Asked = { search: string; tags: string[] };

/** Of these tags, those that leave something of a list when added to it. */
const leavingSome = async (
  db: Db,
  tags: string[],
  asked: Asked,
): Promise<string[]> => {
  const [sizes, meanings] = await Promise.all([
    sizesOf(db, [...tags, ...asked.tags]),
    asked.search ? meaningsOf(db, asked.search) : [],
  ]);
  const checks = meanings.map((terms) => oneOf("shelf.words", terms));
  const leaves = await Promise.all(
    tags.map((tag) =>
      recipesIn(db)
        .findOne(
          {
            "shelf.at": { $exists: true },
            ...havingAll(
              "shelf.tags",
              rarestFirst([tag, ...asked.tags], sizes).map((one) => [one]),
              checks,
            ),
          },
          { projection: { _id: 1 }, maxTimeMS: MAX_CHECK_MS },
        )
        .catch(() => null),
    ),
  );
  return tags.filter((_tag, index) => leaves[index]);
};

/** Enough of a list to tell what it is made of. */
const RECIPES_READ = 200;

/** The tags most seen on the best of a list. */
const tagsWithin = async (db: Db, asked: Asked): Promise<string[]> => {
  const [sizes, meanings] = await Promise.all([
    sizesOf(db, asked.tags),
    asked.search ? meaningsOf(db, asked.search) : [],
  ]);
  const tagged = rarestFirst(asked.tags, sizes).map((tag) => [tag]);
  const recipes = await recipesIn(db)
    .find(
      {
        "shelf.at": { $exists: true },
        ...(meanings.length > 0
          ? havingAll(
              "shelf.words",
              meanings,
              tagged.map((tag) => oneOf("shelf.tags", tag)),
            )
          : havingAll("shelf.tags", tagged.length > 0 ? tagged : [[ANY]])),
      },
      { projection: { "shelf.tags": 1 }, maxTimeMS: MAX_LIST_MS },
    )
    .sort({ [meanings.length > 0 ? "adds" : "trend"]: -1 })
    .limit(RECIPES_READ)
    .toArray();
  const counts = new Map<string, number>();
  for (const tag of recipes.flatMap(({ shelf }) => shelf?.tags ?? [])) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  const common = [...counts.keys()]
    .filter((tag) => !asked.tags.includes(tag))
    .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
    .slice(0, TAGS_READ);
  const open = await tagsIn(db)
    .find({ _id: { $in: common }, isOpen: true }, { projection: { _id: 1 } })
    .map(({ _id }) => _id)
    .toArray();
  return common.filter((tag) => open.includes(tag));
};

/** Every run of these words: "thai", "soup" and "thai soup"; longest first. */
const runsOf = (words: string[]): string[] =>
  words
    .flatMap((_word, from) =>
      words.slice(from).map((_, more) => words.slice(from, from + more + 1)),
    )
    .sort((a, b) => b.length - a.length)
    .map((run) => run.join(" "));

/**
 * Tags for what is typed: the one called that, those that start so, those with
 * a later word that does, then those named within it, "thai" in "thai soup".
 * The most used come first. Only those that leave some of the list asked for.
 * Nothing typed finds the liveliest of them.
 */
export const findTags = async (
  db: Db,
  typed: string,
  asked: Asked = { search: "", tags: [] },
): Promise<string[]> => {
  // Letters, digits and spaces only, so safe in a pattern.
  const name = plainName(typed);
  if (name.length < 2) {
    if (typed.trim()) {
      return [];
    }
    if (asked.search || asked.tags.length > 0) {
      return tagsWithin(db, asked);
    }
    const { trending, common } = await topTags(db);
    return [...trending, ...common];
  }
  const start = name.slice(0, START_LENGTH).trim();
  const names = runsOf(name.split(" ").slice(0, MAX_SEARCHED_WORDS));
  const read = (query: Filter<TagRecord>) =>
    tagsIn(db)
      .find(
        { isOpen: true, ...query },
        { projection: { _id: 1 }, maxTimeMS: MAX_LIST_MS },
      )
      .limit(MATCHES_READ);
  const ids = async (cursor: ReturnType<typeof read>): Promise<string[]> =>
    (await cursor.toArray()).map(({ _id }) => _id);
  const [starting, longer, named] = await Promise.all([
    ids(
      read({ starts: { $in: spellingsOf(start) } })
        .sort({ recipes: -1 })
        .hint({ starts: 1, recipes: -1 }),
    ),
    name.length > START_LENGTH
      ? ids(read({ _id: new RegExp(`^${name}`) }))
      : [],
    ids(read({ _id: { $in: names.flatMap(spellingsOf) } })),
  ]);
  const wanted = spellingsOf(name);
  const orderOf = (tag: string): number => {
    const plain = plainName(tag);
    if (wanted.includes(plain)) {
      return 0;
    }
    if (wanted.some((one) => plain.startsWith(one))) {
      return 1;
    }
    return wanted.some((one) => ` ${plain}`.includes(` ${one}`)) ? 2 : 3;
  };
  const fitting = [...new Set([...starting, ...longer, ...named])]
    .map((tag) => ({ tag, order: orderOf(tag) }))
    // Alike only in the letters that are stored.
    .filter(({ tag, order }) => order < 3 || named.includes(tag))
    .sort((a, b) => a.order - b.order)
    .map(({ tag }) => tag)
    .filter((tag) => !asked.tags.includes(tag))
    .slice(0, MATCHES_READ);
  return (await leavingSome(db, fitting, asked)).slice(0, TAGS_FOUND);
};

const TRENDING_TAGS = 8;
const COMMON_IN_TURN = 40;
/** So that they are not all cuisines. */
const TRENDING_PER_GROUP = 2;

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

const SHELF_LENGTH = 15;
/** Enough to fill a shelf after leaving out what is on those above. */
const SHELF_CANDIDATES = 45;
/** Fewer are not worth a row about what someone likes. */
const SHELF_LEAST = 3;
/** How many of a cook's likes a day is made of. */
const LIKES_READ = 4;
const LIKED_SHELVES = 2;
const COOKS_SHOWN = 12;
/** How many of the best take turns as the recipe of the day. */
const DAILY_CHOICES = 7;
/** What a recipe nobody rated yet counts as. */
const UNRATED = 3500;

/** A row on the front page. */
export type ShelfName =
  "forYou" | "following" | "trending" | "picks" | "top" | "new" | (string & {});

type Row = {
  name: ShelfName;
  /** Of a tag: whether the viewer likes it, or might. */
  why?: "liked" | "try";
  found: RecipeDocument[];
  least?: number;
};

/** One from each list in turn. */
const inTurns = <T>(lists: T[][]): T[] =>
  Array.from({ length: Math.max(0, ...lists.map(({ length }) => length)) })
    .flatMap((_, index) => lists.map((list) => list.at(index)))
    .filter((one) => one !== undefined);

/** Today's best first: what fits the most likes, is well rated, and some luck. */
const bestFor = (
  recipes: RecipeDocument[],
  likes: Taste["likes"],
  luck: (name: string) => number,
): RecipeDocument[] => {
  const score = ({ _id, shelf, rating, imageURL }: RecipeDocument): number =>
    (shelf?.tags ?? []).reduce((sum, tag) => sum + (likes.get(tag) ?? 0), 0) *
    ((rating ?? UNRATED) / UNRATED) ** 2 *
    (imageURL ? 1 : 0.5) *
    (0.5 + luck(_id.toString()));
  return recipes
    .map((recipe) => ({ recipe, score: score(recipe) }))
    .sort((a, b) => b.score - a.score)
    .map(({ recipe }) => recipe);
};

/**
 * The front page: one recipe large, then short rows, none of it repeated. It
 * follows what the viewer has been adding, planning and making, and is made
 * anew each day.
 */
export const readFrontPage = async (
  db: Db,
  viewer: string = VISITOR,
  now = Date.now(),
) => {
  await shelveOlder(db);
  const [
    visible,
    { trending: trendingTags, common },
    followed,
    { likes, seen },
  ] = await Promise.all([
    visibleTo(db, viewer),
    topTags(db),
    followedBy(db, viewer),
    tasteOf(db, viewer, now),
  ]);
  const luck = luckOf(viewer, now);
  const byLuck = (names: string[]): string[] =>
    names.toSorted((a, b) => luck(a) - luck(b));
  // Others take turns where not enough are trending.
  const tags = [...trendingTags, ...byLuck(common.slice(0, COMMON_IN_TURN))];
  const isNewTo = ({ _id, owner }: RecipeDocument): boolean =>
    owner !== viewer && !seen.has(_id.toString());

  const liked = likesToday(likes, luck).slice(0, LIKES_READ);
  const others = byLuck(tags.filter((tag) => !likes.has(tag)));
  const ofGroup = (group: string): string[] =>
    others.filter((tag) => groupOf(tag) === group).slice(0, 1);
  // Something else for those whose taste is known; otherwise one of each.
  const tried =
    liked.length > 0 ? ofGroup("Cuisines") : TASTE_GROUPS.flatMap(ofGroup);

  const read = (query: Filter<RecipeDocument>, field: SortField) =>
    pageAfter(db, { ...visible, ...query }, field, undefined, SHELF_CANDIDATES);
  const tagged = (tag: string) => read({ "shelf.tags": tag }, "trend");
  const [following, trending, picks, top, newest, byLiked, byTried] =
    await Promise.all([
      followed.length > 0 ? read(by(followed), "shelf.at") : [],
      read({ "shelf.tags": ANY }, "trend"),
      read(PICKED, "featuredAt"),
      read({ "shelf.tags": ANY, ...rated("top") }, "rating"),
      read({ "shelf.tags": ANY }, "shelf.at"),
      Promise.all(liked.map(tagged)),
      Promise.all(tried.map(tagged)),
    ]);

  const likedLists = byLiked.map((found) =>
    bestFor(found.filter(isNewTo), likes, luck),
  );
  const forYou = [
    ...new Map(
      inTurns(likedLists).map((recipe) => [recipe._id.toString(), recipe]),
    ).values(),
  ];

  const ofTheDay = (from: RecipeDocument[]): RecipeDocument | undefined => {
    const choices = from.filter(({ imageURL }) => imageURL);
    const fresh = choices.filter(isNewTo);
    return (fresh.length > 0 ? fresh : choices)
      .slice(0, DAILY_CHOICES)
      .toSorted((a, b) => luck(a._id.toString()) - luck(b._id.toString()))
      .at(0);
  };
  const picked = ofTheDay(picks);
  const suggested = picked ? undefined : ofTheDay(forYou);
  const hero = picked ?? suggested ?? ofTheDay([...top, ...trending]);

  const placed = new Set<string>(hero && [hero._id.toString()]);
  const likedRows = liked.map((name, index): Row => ({
    name,
    why: "liked",
    found: likedLists[index],
    least: SHELF_LEAST,
  }));
  const triedRows = tried.map((name, index): Row => ({
    name,
    ...(liked.length > 0 && { why: "try" }),
    found: byTried[index],
  }));
  const rows: Row[] = [
    // Of one like alone it would be that like's own row again.
    ...(liked.length > 1
      ? [{ name: "forYou", found: forYou, least: SHELF_LEAST }]
      : []),
    { name: "following", found: following },
    ...likedRows.slice(0, 1),
    { name: "trending", found: trending },
    { name: "picks", found: picks },
    ...likedRows.slice(1, LIKED_SHELVES),
    {
      name: "top",
      // The best take turns, or it would be the same row for months.
      found: top.toSorted(
        (a, b) => luck(a._id.toString()) - luck(b._id.toString()),
      ),
    },
    ...triedRows,
    { name: "new", found: newest },
  ];
  const shelves = rows.flatMap(({ name, why, found, least = 1 }) => {
    // What is new to the viewer leads the row, then what has a photo.
    const recipes = found
      .filter(({ _id }) => !placed.has(_id.toString()))
      .sort(
        (a, b) =>
          Number(!isNewTo(a)) - Number(!isNewTo(b)) ||
          Number(!a.imageURL) - Number(!b.imageURL),
      )
      .slice(0, SHELF_LENGTH);
    if (recipes.length < least) {
      return [];
    }
    recipes.forEach(({ _id }) => placed.add(_id.toString()));
    return [{ name, why, recipes }];
  });

  // Whoever made what is doing well.
  const cooks = [
    ...new Set(
      [...forYou, ...top, ...trending]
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
    hero: hero && {
      ...shown[0],
      why: picked ? "picked" : suggested ? "forYou" : "today",
    },
    shelves: shelves.map(({ name, why, recipes }) => ({
      name,
      why,
      recipes: shown.slice(start, (start += recipes.length)),
    })),
    tags: [...new Set([...liked, ...trendingOf(tags)])].slice(0, TRENDING_TAGS),
    cooks: cooks.flatMap((id): Cook[] => {
      const name = names.get(id);
      return name ? [{ id, name }] : [];
    }),
  };
};

const findShared = (db: Db, id: string): Promise<RecipeDocument | null> =>
  recipesIn(db).findOne({
    _id: new ObjectId(id),
    $or: [{ isPublic: true }, { hasLink: true }],
    hidden: { $ne: true },
  });

export const isShared = async (db: Db, id: string): Promise<boolean> =>
  (await findShared(db, id)) !== null;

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
  const [names, openTags, credits, copy, mine, follow] = await Promise.all([
    namesOf(db, [recipe.owner]),
    openTagsOf(db, [recipe]),
    creditsOf(db, recipe),
    viewer ? copyOf(db, viewer, id) : null,
    viewer ? ratingBy(db, recipe._id, viewer) : undefined,
    viewer
      ? db.collection("follows").findOne({ userId: viewer, cook: recipe.owner })
      : null,
  ]);
  const isOwn = viewer !== undefined && recipe.owner === viewer;
  return {
    ...asShared(recipe, names, openTags),
    ...credits,
    data: recipe.data ?? "",
    editedAt: recipe.editedAt,
    /** The viewer's own recipe, or the copy they added. */
    inLibrary: isOwn ? id : copy?._id.toString(),
    isOwn,
    ...(!recipe.isPublic && { isUnlisted: true }),
    adds: recipe.adds ?? 0,
    myStars: mine?.stars,
    myReview: mine?.text,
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
      copiedFrom: {
        id,
        ...(creatorName && { name: creatorName }),
        ...(recipe.copiedFrom && {
          root: recipe.copiedFrom.root ?? recipe.copiedFrom.id,
        }),
        wording: wordingOf(recipe.data),
      },
    });
    await raiseTrend(db, recipe, owner, WORTH.add, { adds: 1 });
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

/** A second copy of the cook's own recipe: private, with the same credit. */
export const duplicateRecipe = async (
  db: Db,
  id: ObjectId,
  owner: string,
): Promise<RecipeDocument | null> => {
  const recipe = await recipesIn(db).findOne({ _id: id, owner });
  if (!recipe) {
    return null;
  }
  const { title, data, tags, emoji, imageURL, sourceUrl, copiedFrom } = recipe;
  const _id = new ObjectId();
  const duplicate: RecipeDocument = {
    _id,
    owner,
    isPublic: false,
    title: `${title} (copy)`,
    data,
    tags,
    createdAt: new Date(),
    emoji,
    imageURL: imageURL ? await copyPhoto(imageURL, owner) : "",
    ...(recipe.autoTagged && { autoTagged: true }),
    ...(sourceUrl && { sourceUrl }),
    ...(copiedFrom && {
      copiedFrom: { ...copiedFrom, duplicate: _id.toString() },
    }),
  };
  await recipesIn(db).insertOne(duplicate);
  return duplicate;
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
