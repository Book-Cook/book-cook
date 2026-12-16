import type { MutableRefObject } from "react";
import type { LexicalEditor } from "lexical";

export type Recipe = {
  _id: string;
  imageURL: string;
  title: string;
  createdAt: string;
  data: string;
  tags: string[];
  emoji: string;
  owner: string;
  isPublic: boolean;
  savedCount?: number;
  viewCount?: number;
  publishedAt?: string;
  creatorName?: string;
  /** Page the recipe was imported from. */
  sourceUrl?: string;
};

export type RecipeEditHandlers = {
  onTitleChange: (title: string) => void;
  onEmojiChange: (emoji: string) => void;
  onTagsChange: (tags: string[]) => void;
};

export type RecipeViewProps = RecipeEditHandlers & {
  /** Seeds the page once; edits are reported through the handlers. */
  recipe: Recipe;
  /** Id of the saved recipe; null for a draft that has not been created yet. */
  recipeId: string | null;
  editorRef: MutableRefObject<LexicalEditor | null>;
  onContentChange: () => void;
  /** Opens cook mode; omitted until the recipe is saved. */
  onCook?: () => void;
  /** Adds the recipe to the meal plan; omitted until the recipe is saved. */
  onPlan?: () => void;
};
