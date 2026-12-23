export type SortOption = { value: string; label: string };

export const RECIPE_SORT_OPTIONS: SortOption[] = [
  { value: "dateNewest", label: "Sort by date (newest)" },
  { value: "dateOldest", label: "Sort by date (oldest)" },
  { value: "ascTitle", label: "Sort by title (ascending)" },
  { value: "descTitle", label: "Sort by title (descending)" },
];

export type RecipeSortDropdownProps = {
  value: string;
  onValueChange: (value: string) => void;
  /** Defaults to the recipes page's sort orders. */
  options?: SortOption[];
  className?: string;
};
