export type RecipeTagsProps = {
  tags: string[];
  /** Absent when the viewer can't change them. */
  onTagsChange?: (tags: string[]) => void;
};
