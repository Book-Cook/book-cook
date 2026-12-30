export type RecipeTagsProps = {
  tags: string[];
  onTagClick?: (tag: string) => void;
  onTagsChange?: (tags: string[]) => void;
  editable?: boolean;
  /** Collections there are already, to pick from. */
  suggestions?: string[];
};
