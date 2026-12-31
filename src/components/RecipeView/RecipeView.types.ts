import type { MutableRefObject } from "react";

import type { RecipeEditorHandle } from "../TextEditor/TextEditor.types";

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
  /** Anyone with its link can see it, though it isn't published. */
  hasLink?: boolean;
  savedCount?: number;
  viewCount?: number;
  publishedAt?: string;
  creatorName?: string;
  /** Page the recipe was imported from. */
  sourceUrl?: string;
  /** The shared recipe this one was added from. */
  copiedFrom?: { id: string; name?: string };
  /** Of a copy: it says something the original doesn't. */
  isChanged?: boolean;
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
  /** Whether it can be tagged; only its owner's call. */
  canTag?: boolean;
  editorRef: MutableRefObject<RecipeEditorHandle | null>;
  /** The editor replaced the read-only text and can now be read. */
  onEditorReady: () => void;
  onContentChange: () => void;
  /** Opens cook mode; omitted until the recipe is saved. */
  onCook?: () => void;
  /** Adds the recipe to the meal plan; omitted until the recipe is saved. */
  onPlan?: () => void;
};
