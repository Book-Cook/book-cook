import type { Collection, Db, ObjectId } from "mongodb";

import { planItemsOf } from "./mealPlan";
import { recipesIn, tagsIn } from "./shelves";
import { groupOf } from "../utils/communityTags";

const DAY_MS = 24 * 60 * 60 * 1000;

/** What each thing a cook does says about what they like. */
const SAYS = { view: 1, plan: 2, add: 3, cook: 4, love: 4 } as const;

/** How long until it says half as much. */
const HALF_LIFE_MS = 14 * DAY_MS;
/**
 * Having a recipe keeps saying a little, however old it is. All of a library
 * says no more than one meal made lately, or a new mood would never show.
 */
const HAS = 0.3;
const MOST_FOR_LIBRARY = 4;
const LOVED = 4;

/** The latest of each; older ones would hardly count. */
const RECIPES_READ = 300;
const ACTS_READ = 60;

/** The kinds of tag that say what someone is in the mood for. */
export const TASTE_GROUPS = ["Cuisines", "Dishes", "Ingredients"];
/** More than one thing done, so one odd recipe changes nothing. */
const LEAST_LIKED = 4;

type Cooked = {
  userId: string;
  recipeId: ObjectId;
  day: string;
  tags: string[];
  at: Date;
};

const cooksIn = (db: Db): Collection<Cooked> => db.collection("recipe_cooks");

/** Remembers that a cook made one of their recipes: once a day for each. */
export const recordCooked = async (
  db: Db,
  recipeId: ObjectId,
  userId: string,
): Promise<void> => {
  const recipe = await recipesIn(db).findOne(
    { _id: recipeId, owner: userId },
    { projection: { tags: 1 } },
  );
  if (!recipe) {
    return;
  }
  const at = new Date();
  // Records are deleted after some months: see `ensureIndexes`.
  await cooksIn(db).updateOne(
    { userId, recipeId, day: at.toISOString().slice(0, 10) },
    { $set: { tags: recipe.tags ?? [], at } },
    { upsert: true },
  );
};

export type Taste = {
  /** How much each tag is liked, the most first. */
  likes: Map<string, number>;
  /** Shared recipes opened or added before today. */
  seen: Set<string>;
};

/**
 * What a cook likes, from what they add, plan, make, open and rate. Rare tags
 * say more than common ones: many recipes have chicken in them.
 */
export const tasteOf = async (
  db: Db,
  userId: string,
  now = Date.now(),
): Promise<Taste> => {
  type Seen = { recipeId: ObjectId; at?: Date; stars?: number };
  const latest = (name: string, filter: object = {}) =>
    db
      .collection<Seen & { userId: string }>(name)
      .find({ userId, ...filter })
      .sort({ at: -1 })
      .limit(ACTS_READ)
      .toArray();
  const [own, plans, cooked, views, loved] = await Promise.all([
    recipesIn(db)
      .find(
        { owner: userId },
        { projection: { tags: 1, createdAt: 1, "copiedFrom.id": 1 } },
      )
      .sort({ createdAt: -1 })
      .limit(RECIPES_READ)
      .toArray(),
    db
      .collection("mealPlans")
      .find({
        userId,
        date: { $gte: new Date(now - 30 * DAY_MS).toISOString().slice(0, 10) },
      })
      .toArray(),
    cooksIn(db).find({ userId }).sort({ at: -1 }).limit(ACTS_READ).toArray(),
    latest("recipe_views"),
    latest("recipe_ratings", { stars: { $gte: LOVED } }),
  ]);
  const shared = await recipesIn(db)
    .find(
      { _id: { $in: [...views, ...loved].map(({ recipeId }) => recipeId) } },
      { projection: { "shelf.tags": 1 } },
    )
    .toArray();
  const tagsById = new Map<string, string[]>([
    ...shared.map(({ _id, shelf }): [string, string[]] => [
      _id.toString(),
      shelf?.tags ?? [],
    ]),
    ...own.map(({ _id, tags }): [string, string[]] => [
      _id.toString(),
      tags ?? [],
    ]),
  ]);

  const said = new Map<string, number>();
  const add = (tags: string[], worth: number, at = 0): void => {
    const left = Math.min(1, 2 ** ((at - now) / HALF_LIFE_MS));
    tags.forEach((tag) => said.set(tag, (said.get(tag) ?? 0) + worth * left));
  };
  const tagsOf = (id: { toString: () => string }): string[] =>
    tagsById.get(id.toString()) ?? [];
  own.forEach(({ tags }) =>
    tags?.forEach((tag) =>
      said.set(tag, Math.min(MOST_FOR_LIBRARY, (said.get(tag) ?? 0) + HAS)),
    ),
  );
  own.forEach(({ tags, createdAt }) =>
    add(tags ?? [], SAYS.add, Number(createdAt)),
  );
  cooked.forEach(({ tags, at }) => add(tags, SAYS.cook, Number(at)));
  views.forEach(({ recipeId, at }) =>
    add(tagsOf(recipeId), SAYS.view, Number(at ?? 0)),
  );
  loved.forEach(({ recipeId, at }) =>
    add(tagsOf(recipeId), SAYS.love, Number(at ?? 0)),
  );
  plans.forEach((plan) =>
    planItemsOf(plan).forEach(
      (item) =>
        "recipeId" in item &&
        add(tagsOf(item.recipeId), SAYS.plan, Date.parse(String(plan.date))),
    ),
  );

  const liked = [...said].filter(
    ([tag, worth]) =>
      worth >= LEAST_LIKED && TASTE_GROUPS.includes(groupOf(tag)),
  );
  // A cook's own tags, such as "date night", are not among these.
  const known = new Map(
    await tagsIn(db)
      .find(
        { _id: { $in: liked.map(([tag]) => tag) }, isOpen: true },
        { projection: { recipes: 1 } },
      )
      .map(({ _id, recipes }): [string, number] => [_id, recipes])
      .toArray(),
  );
  const today = now - (now % DAY_MS);
  return {
    likes: new Map(
      liked
        .flatMap(([tag, worth]): [string, number][] => {
          const recipes = known.get(tag);
          return recipes === undefined
            ? []
            : [[tag, worth / (recipes + 500) ** 0.5]];
        })
        .sort(([, a], [, b]) => b - a),
    ),
    // Only up to today, so that a page looks the same on coming back to it.
    seen: new Set([
      ...views
        .filter(({ at }) => Number(at) < today)
        .map(({ recipeId }) => recipeId.toString()),
      ...own.flatMap(({ copiedFrom, createdAt }) =>
        copiedFrom && Number(createdAt) < today ? [copiedFrom.id] : [],
      ),
    ]),
  };
};

/**
 * A number from 0 to 1 for each name: the same all day for one person, and
 * another the next day.
 */
export const luckOf = (userId: string, now = Date.now()) => {
  const seed = `${Math.floor(now / DAY_MS)} ${userId} `;
  return (name: string): number => {
    let hash = 2166136261;
    for (const letter of `${seed}${name}`) {
      hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 16777619);
    }
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
    return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
  };
};

/**
 * The likes in today's order. What is liked twice as much leads four times as
 * often: a favourite is there most days, and the rest take turns.
 */
export const likesToday = (
  likes: Taste["likes"],
  luck: (name: string) => number,
): string[] =>
  [...likes]
    .map(([tag, worth]) => ({ tag, turn: Math.log(luck(tag)) / worth ** 2 }))
    .sort((a, b) => b.turn - a.turn)
    .map(({ tag }) => tag);
