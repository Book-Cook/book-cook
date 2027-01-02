export type RecipeTagsProps = {
  tags: string[];
  /** Where a tag leads. The cook's own recipes with it, unless given. */
  hrefOf?: (tag: string) => string;
  /** Absent when the viewer can't change them. */
  onTagsChange?: (tags: string[]) => void;
};
