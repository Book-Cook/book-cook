export type SortOption = { value: string; label: string };

export const RECIPE_SORT_OPTIONS: SortOption[] = [
  { value: "dateNewest", label: "Newest" },
  { value: "dateOldest", label: "Oldest" },
  { value: "ascTitle", label: "Title A–Z" },
  { value: "descTitle", label: "Title Z–A" },
];

export type RecipeSortDropdownProps = {
  value: string;
  onValueChange: (value: string) => void;
  /** Defaults to the recipes page's sort orders. */
  options?: SortOption[];
  className?: string;
};
