import { RECIPE_SORT_OPTIONS } from "./sortOptions";
import type { RecipeSortDropdownProps } from "./sortOptions";
import {
  Dropdown,
  DropdownCaret,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
  DropdownValue,
} from "../Dropdown";

type RecipeSortSelectProps = RecipeSortDropdownProps & {
  defaultOpen?: boolean;
  autoFocus?: boolean;
};

export const RecipeSortSelect = ({
  value,
  onValueChange,
  defaultOpen,
  autoFocus,
}: RecipeSortSelectProps) => (
  <Dropdown
    value={value}
    onValueChange={onValueChange}
    defaultOpen={defaultOpen}
  >
    <DropdownTrigger autoFocus={autoFocus === true || defaultOpen === true}>
      <DropdownValue />
      <DropdownCaret />
    </DropdownTrigger>
    <DropdownContent>
      {RECIPE_SORT_OPTIONS.map((option) => (
        <DropdownItem key={option.value} value={option.value}>
          {option.label}
        </DropdownItem>
      ))}
    </DropdownContent>
  </Dropdown>
);