export const RECIPE_SORT_OPTIONS = [
  { value: "dateNewest", label: "Sort by date (newest)" },
  { value: "dateOldest", label: "Sort by date (oldest)" },
  { value: "ascTitle", label: "Sort by title (ascending)" },
  { value: "descTitle", label: "Sort by title (descending)" },
] as const;

export type RecipeSortDropdownProps = {
  value: string;
  onValueChange: (value: string) => void;
};