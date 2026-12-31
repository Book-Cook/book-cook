import { DotsThreeIcon, LinkBreakIcon } from "@phosphor-icons/react";

import styles from "./RecipeTopBar.module.css";
import {
  Menu,
  MenuContent,
  MenuDeleteItem,
  MenuItem,
  MenuTrigger,
} from "../Menu";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

type RecipeOptionsMenuProps = DeferredMenuProps & {
  isCopy: boolean;
  /** Omitted while no link opens it, or once it is published. */
  onStopLink?: () => void;
  onDelete: () => void;
};

export const RecipeOptionsMenu = ({
  isCopy,
  onStopLink,
  onDelete,
  defaultOpen,
  autoFocus,
}: RecipeOptionsMenuProps): React.ReactElement => (
  <Menu modal={false} defaultOpen={defaultOpen}>
    <MenuTrigger>
      <button
        type="button"
        className={styles.iconButton}
        aria-label="Recipe options"
        autoFocus={autoFocus}
      >
        <DotsThreeIcon size={18} weight="bold" />
      </button>
    </MenuTrigger>
    <MenuContent align="end">
      {onStopLink && (
        <MenuItem startIcon={<LinkBreakIcon size={16} />} onSelect={onStopLink}>
          Turn off link
        </MenuItem>
      )}
      <MenuDeleteItem onSelect={onDelete}>
        {isCopy ? "Remove from your recipes" : "Delete"}
      </MenuDeleteItem>
    </MenuContent>
  </Menu>
);
