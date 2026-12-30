import {
  DotsThreeIcon,
  PencilSimpleIcon,
  PlusIcon,
} from "@phosphor-icons/react";

import {
  Menu,
  MenuContent,
  MenuDeleteItem,
  MenuItem,
  MenuTrigger,
} from "../Menu";
import bar from "../RecipePage/RecipeTopBar.module.css";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

export const TagMenuContent = ({
  onAdd,
  onRename,
  onDelete,
  defaultOpen,
  autoFocus,
}: DeferredMenuProps & {
  onAdd: () => void;
  onRename: () => void;
  onDelete: () => void;
}) => (
  <Menu modal={false} defaultOpen={defaultOpen}>
    <MenuTrigger>
      <button
        type="button"
        className={bar.iconButton}
        aria-label="Edit tag"
        autoFocus={autoFocus}
      >
        <DotsThreeIcon size={18} weight="bold" />
      </button>
    </MenuTrigger>
    <MenuContent align="end">
      <MenuItem startIcon={<PlusIcon size={16} />} onSelect={onAdd}>
        Add recipes
      </MenuItem>
      <MenuItem startIcon={<PencilSimpleIcon size={16} />} onSelect={onRename}>
        Rename
      </MenuItem>
      <MenuDeleteItem onSelect={onDelete} />
    </MenuContent>
  </Menu>
);
