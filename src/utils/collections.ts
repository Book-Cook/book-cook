export const COLLECTIONS_URL = "/api/recipes/collections";

/** Every recipe with the same tag; the app calls it just a tag. */
export type Collection = {
  name: string;
  count: number;
  /** How much the cook used it lately. */
  used?: number;
};

/**
 * Having a recipe keeps saying a little, however old it is. All of a library
 * says no more than one meal made lately, or a new mood would never show.
 */
const HAS = 0.3;
const MOST_FOR_LIBRARY = 4;

export const worthOfHaving = (recipes: number): number =>
  Math.min(MOST_FOR_LIBRARY, recipes * HAS);

/**
 * How early to offer a tag: by how much it was used lately, less so when it is
 * on a lot of recipes. "Dinner" says little about what someone wants tonight.
 */
export const usefulness = ({ count, used = 0 }: Collection): number =>
  (used + worthOfHaving(count)) / Math.sqrt(count + 10);

/** Enough to be found by, too few to turn up everywhere. */
export const MAX_TAGS = 6;

export type Tagged = { tags?: string[] | null };

/** As tags have always been stored. */
export const collectionName = (text: string): string =>
  text.trim().replace(/\s+/g, " ").toLowerCase();

export const collectionTitle = (name: string): string =>
  name.charAt(0).toUpperCase() + name.slice(1);

/** How many recipes have each tag, the most useful first. */
export const collectionsOf = (
  recipes: Tagged[],
  usedOf: (name: string) => number | undefined = () => undefined,
): Collection[] => {
  const counts = new Map<string, number>();
  for (const { tags } of recipes) {
    for (const name of new Set(tags ?? [])) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([name, count]) => ({ name, count, used: usedOf(name) }))
    .sort(
      (a, b) => usefulness(b) - usefulness(a) || a.name.localeCompare(b.name),
    );
};
