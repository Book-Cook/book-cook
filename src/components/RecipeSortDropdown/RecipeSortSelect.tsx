import type { RecipeSortDropdownProps, SortOption } from "./sortOptions";
import {
  Dropdown,
  DropdownCaret,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
  DropdownValue,
} from "../Dropdown";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

type RecipeSortSelectProps = DeferredMenuProps &
  Omit<RecipeSortDropdownProps, "options"> & { options: SortOption[] };

export const RecipeSortSelect = ({
  value,
  onValueChange,
  options,
  className,
  defaultOpen,
  autoFocus,
}: RecipeSortSelectProps) => (
  <Dropdown
    value={value}
    onValueChange={onValueChange}
    defaultOpen={defaultOpen}
  >
    <DropdownTrigger
      aria-label="Sort by"
      className={className}
      autoFocus={autoFocus === true || defaultOpen === true}
    >
      <DropdownValue />
      <DropdownCaret />
    </DropdownTrigger>
    <DropdownContent>
      {options.map((option) => (
        <DropdownItem key={option.value} value={option.value}>
          {option.label}
        </DropdownItem>
      ))}
    </DropdownContent>
  </Dropdown>
);
