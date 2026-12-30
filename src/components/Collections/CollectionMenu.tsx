import {
  DotsThreeIcon,
  PencilSimpleIcon,
  SortAscendingIcon,
} from "@phosphor-icons/react";

import {
  Menu,
  MenuContent,
  MenuDeleteItem,
  MenuItem,
  MenuOptions,
  MenuTrigger,
} from "../Menu";
import bar from "../RecipePage/RecipeTopBar.module.css";
import { RECIPE_SORT_OPTIONS } from "../RecipeSortDropdown/sortOptions";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

export const CollectionMenu = ({
  sort,
  onSortChange,
  onRename,
  onDelete,
  defaultOpen,
  autoFocus,
}: DeferredMenuProps & {
  sort: string;
  onSortChange: (sort: string) => void;
  onRename: () => void;
  onDelete: () => void;
}) => (
  <Menu modal={false} defaultOpen={defaultOpen}>
    <MenuTrigger>
      <button
        type="button"
        className={bar.iconButton}
        aria-label="More"
        autoFocus={autoFocus}
      >
        <DotsThreeIcon size={18} weight="bold" />
      </button>
    </MenuTrigger>
    <MenuContent align="end">
      <MenuOptions
        label="Sort by"
        startIcon={<SortAscendingIcon size={16} />}
        options={RECIPE_SORT_OPTIONS}
        value={sort}
        onValueChange={onSortChange}
      />
      <MenuItem startIcon={<PencilSimpleIcon size={16} />} onSelect={onRename}>
        Rename
      </MenuItem>
      <MenuDeleteItem onSelect={onDelete} />
    </MenuContent>
  </Menu>
);
