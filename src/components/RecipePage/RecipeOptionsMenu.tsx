import {
  CopyIcon,
  DotsThreeIcon,
  LinkBreakIcon,
  PrinterIcon,
} from "@phosphor-icons/react";

import styles from "./RecipeTopBar.module.css";
import {
  Menu,
  MenuContent,
  MenuDeleteItem,
  MenuItem,
  MenuTrigger,
} from "../Menu";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

export type RecipeOptionsProps = {
  isCopy: boolean;
  onPrint: () => void;
  /** Omitted for a recipe that is not the cook's own. */
  onDuplicate?: () => void;
  /** Omitted while no link opens it, or once it is published. */
  onStopLink?: () => void;
  /** Omitted for a recipe that is not the cook's own. */
  onDelete?: () => void;
};

export const RecipeOptionsMenu = ({
  isCopy,
  onPrint,
  onDuplicate,
  onStopLink,
  onDelete,
  defaultOpen,
  autoFocus,
}: RecipeOptionsProps & DeferredMenuProps): React.ReactElement => (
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
      {onDuplicate && (
        <MenuItem startIcon={<CopyIcon size={16} />} onSelect={onDuplicate}>
          Duplicate
        </MenuItem>
      )}
      <MenuItem startIcon={<PrinterIcon size={16} />} onSelect={onPrint}>
        Print
      </MenuItem>
      {onStopLink && (
        <MenuItem startIcon={<LinkBreakIcon size={16} />} onSelect={onStopLink}>
          Turn off link
        </MenuItem>
      )}
      {onDelete && (
        <MenuDeleteItem onSelect={onDelete}>
          {isCopy ? "Remove from your recipes" : "Delete"}
        </MenuDeleteItem>
      )}
    </MenuContent>
  </Menu>
);
