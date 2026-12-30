export const COLLECTIONS_URL = "/api/recipes/collections";

/** A collection is every recipe with the same tag. */
export type Collection = {
  name: string;
  count: number;
  emoji?: string;
  imageURL?: string;
};

export type CollectionChange = {
  name: string;
  /** What it was called before. */
  from?: string;
  add: string[];
  remove: string[];
};

export const MAX_COLLECTION_NAME = 40;

export type Tagged = {
  tags?: string[] | null;
  emoji?: string;
  imageURL?: string;
};

/** As tags have always been stored. */
export const collectionName = (text: string): string =>
  text.trim().replace(/\s+/g, " ").toLowerCase();

export const collectionTitle = (name: string): string =>
  name.charAt(0).toUpperCase() + name.slice(1);

/** Largest first. The newest recipe with a photo, given first, is the cover. */
export const collectionsOf = (recipes: Tagged[]): Collection[] => {
  const byName = new Map<string, Collection>();
  for (const { tags, emoji, imageURL } of recipes) {
    for (const name of new Set(tags ?? [])) {
      const found = byName.get(name);
      if (found) {
        found.count += 1;
        if (imageURL && !found.imageURL) {
          found.imageURL = imageURL;
        }
      } else {
        byName.set(name, { name, count: 1, emoji, imageURL });
      }
    }
  }
  return [...byName.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
};

/** A recipe's tags after the change, as the server will store them. */
export const changedTags = (
  id: string,
  tags: string[],
  { name, from, add, remove }: CollectionChange,
): string[] => {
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
