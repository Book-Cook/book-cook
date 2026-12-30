export const COLLECTIONS_URL = "/api/recipes/collections";

/** A collection is every recipe with the same tag. */
export type Collection = {
  name: string;
  count: number;
  /** When it last gained, lost or changed something. */
  editedAt: string;
  /** Its newest recipes, those with a photo first. */
  covers: Cover[];
};

export type Cover = { emoji?: string; imageURL?: string };

export const MAX_COVERS = 3;

export type CollectionChange = {
  name: string;
  /** What it was called before. */
  from?: string;
  add: string[];
  remove: string[];
  /** Takes every recipe out and forgets the collection. */
  isDeleted?: boolean;
};

export const MAX_COLLECTION_NAME = 40;

export type Tagged = Cover & {
  tags?: string[] | null;
  createdAt?: string | Date;
};

/** As tags have always been stored. */
export const collectionName = (text: string): string =>
  text.trim().replace(/\s+/g, " ").toLowerCase();

export const collectionTitle = (name: string): string =>
  name.charAt(0).toUpperCase() + name.slice(1);

/**
 * Most recently edited first, given recipes newest first. One never edited
 * counts from its newest recipe. Those in `kept` are there even when empty.
 */
export const collectionsOf = (
  recipes: Tagged[],
  editedAt: (name: string) => string | Date | undefined = () => undefined,
  kept: string[] = [],
): Collection[] => {
  const byName = new Map<string, Tagged[]>(kept.map((name) => [name, []]));
  for (const recipe of recipes) {
    for (const name of new Set(recipe.tags ?? [])) {
      const found = byName.get(name);
      if (found) {
        found.push(recipe);
      } else {
        byName.set(name, [recipe]);
      }
    }
  }
  const timeOf = (date: string | Date | undefined): number =>
    date ? new Date(date).getTime() || 0 : 0;
  return [...byName]
    .map(([name, inside]) => ({
      name,
      count: inside.length,
      editedAt: new Date(
        Math.max(timeOf(editedAt(name)), timeOf(inside.at(0)?.createdAt)),
      ).toISOString(),
      covers: [
        ...inside.filter(({ imageURL }) => imageURL),
        ...inside.filter(({ imageURL }) => !imageURL),
      ]
        .slice(0, MAX_COVERS)
        .map(({ emoji, imageURL }) => ({ emoji, imageURL })),
    }))
    .sort(
      (a, b) =>
        b.editedAt.localeCompare(a.editedAt) || a.name.localeCompare(b.name),
    );
};

/** A recipe's tags after the change, as the server will store them. */
export const changedTags = (
  id: string,
  tags: string[],
  { name, from, add, remove, isDeleted }: CollectionChange,
): string[] => {
  if (isDeleted) {
    return tags.filter((tag) => tag !== name);
  }
  const renamed =
    from !== undefined && from !== name && tags.includes(from)
      ? [...tags.filter((tag) => tag !== from && tag !== name), name]
      : tags;
  if (remove.includes(id)) {
    return renamed.filter((tag) => tag !== name);
  }
  return add.includes(id) && !renamed.includes(name)
    ? [...renamed, name]
    : renamed;
};
