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

/** The first of each kind: enough to find a recipe by, without a wall of tags. */
export const mainTags = (tags: string[]): string[] => {
  const seen = new Set<string>();
  return tags.filter((tag) => {
    const group = groupOf(tag);
    return !seen.has(group) && seen.add(group);
  });
};
