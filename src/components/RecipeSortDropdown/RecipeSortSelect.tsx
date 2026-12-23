import type { RecipeSortDropdownProps, SortOption } from "./sortOptions";
import { Dropdown } from "../Dropdown";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

type RecipeSortSelectProps = DeferredMenuProps &
  Omit<RecipeSortDropdownProps, "options"> & { options: SortOption[] };

export const RecipeSortSelect = ({
  defaultOpen,
  autoFocus,
  ...props
}: RecipeSortSelectProps) => (
  <Dropdown
    {...props}
    aria-label="Sort by"
    defaultOpen={defaultOpen}
    autoFocus={autoFocus === true || defaultOpen === true}
  />
);
