/**
 * Every tag Community knows, by what it says about a dish. A cook's own tags
 * stay private, so "date night" is never shown to strangers.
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

export const isCommunityTag = (tag: string): tag is CommunityTag =>
  (COMMUNITY_TAGS as string[]).includes(tag);

export const groupOf = (tag: CommunityTag): string =>
  TAG_GROUPS.find(({ tags }) => (tags as readonly string[]).includes(tag))
    ?.name ?? "";

/** The first of each kind: enough to find a recipe by, without a wall of tags. */
export const mainTags = (tags: CommunityTag[]): CommunityTag[] => {
  const seen = new Set<string>();
  return tags.filter((tag) => {
    const group = groupOf(tag);
    return !seen.has(group) && seen.add(group);
  });
};
