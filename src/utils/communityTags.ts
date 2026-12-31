/**
 * The tags told from a recipe's text, by what they say about a dish. Community
 * has more: a dish that enough cooks name in their titles becomes one too. A
 * cook's own tags stay private, so "date night" is never shown to strangers.
 */
export const TAG_GROUPS = [
  {
    name: "Meals",
    tags: ["dinner", "breakfast", "dessert", "snacks", "drinks"],
  },
  {
    name: "Cuisines",
    tags: [
      "italian",
      "mexican",
      "indian",
      "chinese",
      "japanese",
      "thai",
      "korean",
      "vietnamese",
      "greek",
      "french",
      "spanish",
      "middle eastern",
      "moroccan",
      "caribbean",
      "southern",
      "british",
    ],
  },
  {
    name: "Ingredients",
    tags: [
      "chicken",
      "beef",
      "pork",
      "lamb",
      "turkey",
      "seafood",
      "tofu",
      "eggs",
      "beans",
      "mushrooms",
      "potatoes",
      "cheese",
      "chocolate",
    ],
  },
  {
    name: "Dishes",
    tags: [
      "pasta",
      "noodles",
      "rice",
      "soup",
      "salad",
      "curry",
      "stew",
      "pizza",
      "tacos",
      "burgers",
      "sandwiches",
      "bread",
      "cakes",
      "cookies",
      "pies",
      "sauces",
    ],
  },
  {
    name: "Ways to cook",
    tags: [
      "quick",
      "vegetarian",
      "vegan",
      "gluten free",
      "baking",
      "one pot",
      "slow cooker",
      "air fryer",
      "grilled",
      "no bake",
      "spicy",
    ],
  },
] as const;

export type CommunityTag = (typeof TAG_GROUPS)[number]["tags"][number];

export const COMMUNITY_TAGS: CommunityTag[] = TAG_GROUPS.flatMap(
  ({ tags }): readonly CommunityTag[] => tags,
);

/** Could be one, wherever it came from. */
export const isTagName = (tag: string): boolean =>
  /^[\p{L}\p{N}][\p{L}\p{N}' -]{0,39}$/u.test(tag);

export const groupOf = (tag: string): string =>
  TAG_GROUPS.find(({ tags }) => (tags as readonly string[]).includes(tag))
    ?.name ?? "Dishes";

/**
 * The well-known tag that is meant by typing its name, or one or many of it:
 * "Noodle". The server knows the rest.
 */
export const tagCalled = (text: string): string | undefined => {
  const name = text.trim().toLowerCase().replace(/\s+/g, " ");
  return COMMUNITY_TAGS.find((tag) =>
    [name, `${name}s`, name.replace(/s$/, "")].includes(tag),
  );
};

/** Kinds of which a dish is mostly one. */
const ONE_OF = ["Meals", "Cuisines", "Ingredients"];

/** Has to be on this much of a list to be worth narrowing it to. */
const LEAST_SHARE = 0.05;
const LEAST_COUNT = 2;

/**
 * Tags that narrow a list, the most common first. Leaves out any that say what
 * was asked for again, or another of its kind: no "pork" once "beef" is chosen.
 */
export const narrowingTags = (
  recipes: { tags?: string[] }[],
  { search = "", tags: chosen = [] }: { search?: string; tags?: string[] },
): string[] => {
  const counts = new Map<string, number>();
  for (const tag of recipes.flatMap(({ tags }) => tags ?? [])) {
    counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  const asked = [search.toLowerCase(), ...chosen].join(" ").split(/\s+/);
  const kinds = chosen.map(groupOf).filter((kind) => ONE_OF.includes(kind));
  return [...counts]
    .filter(
      ([tag, count]) =>
        count < recipes.length &&
        count >= Math.max(LEAST_COUNT, recipes.length * LEAST_SHARE) &&
        !kinds.includes(groupOf(tag)) &&
        !tag.split(" ").some((word) => asked.includes(word)),
    )
    .sort(([, a], [, b]) => b - a)
    .map(([tag]) => tag);
};

/** Few enough of a kind to take in at a glance; the rest are searched for. */
const SHOWN_PER_GROUP = 10;

/** The first of each kind, in a fixed order, so each is where it was last time. */
export const groupTags = (tags: string[]): { name: string; tags: string[] }[] =>
  TAG_GROUPS.map(({ name }) => ({
    name,
    tags: tags
      .filter((tag) => groupOf(tag) === name)
      .slice(0, SHOWN_PER_GROUP)
      .sort(),
  })).filter((group) => group.tags.length > 0);

/** The first of each kind: enough to find a recipe by, without a wall of tags. */
export const mainTags = (tags: string[]): string[] => {
  const seen = new Set<string>();
  return tags.filter((tag) => {
    const group = groupOf(tag);
    return !seen.has(group) && seen.add(group);
  });
};
