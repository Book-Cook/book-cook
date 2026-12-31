/** Someone who shares recipes. */
export type Cook = { id: string; name: string };

export type Recipe = {
  /**
   * The id of the recipe
   */
  _id: string;

  /**
   * The url of the image to display for the recipe.
   */
  imageURL: string;

  /**
   *  The title of the recipe.
   */
  title: string;

  /**
   * The date the recipe was created.
   */
  createdAt: string;

  /**
   * The data of the recipe in markdown.
   */
  data: string;

  /**
   * The list of tags for the recipe.
   */
  tags: string[];

  /**
   * The emoji icon for the recipe. Used as a fallback for the image.
   * If the image is not available, this emoji will be displayed.
   */
  emoji: string;

  /**
   * The owner of the recipe.
   */
  owner: string;

  /**
   * Whether the recipe is public or not.
   */
  isPublic: boolean;

  /**
   * The page the recipe was imported from, if it was imported.
   */
  sourceUrl?: string;

  /**
   * The number of times this recipe has been saved by users.
   */
  savedCount?: number;

  /**
   * The number of times this recipe has been viewed.
   */
  viewCount?: number;

  /**
   * The date when the recipe was made public.
   */
  publishedAt?: string;

  /**
   * The display name of the recipe creator (for public recipes).
   */
  creatorName?: string;

  /** That creator's page. Of a shared recipe. */
  cook?: Cook;

  /** What cooks who rated a shared recipe gave it, out of five. */
  stars?: { average: number; count: number };

  /** How many cooks opened a shared recipe. */
  views?: number;

  /** The shared recipe this one was added from. */
  copiedFrom?: { id: string; name?: string };

  /** Of a shared recipe: it is someone's version of another one. */
  isFork?: boolean;

  /** Of a shared recipe: the viewer's own, or the copy they added. */
  inLibrary?: string;

  /** False for a recipe the viewer can only read. */
  canEdit?: boolean;
};

/** Whose recipe another was made from; `id` while it is still shared. */
export type Credit = { id?: string; name: string };

/** The parts of a recipe edited on the recipe page. */
export type RecipeContent = {
  title: string;
  data: string;
  tags: string[];
  emoji: string;
};

export type CreateRecipeResponse = { message: string; recipeId: string };
