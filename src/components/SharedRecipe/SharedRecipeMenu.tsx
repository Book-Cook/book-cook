import { DotsThreeIcon, FlagIcon, StarIcon } from "@phosphor-icons/react";

import { Menu, MenuContent, MenuItem, MenuTrigger } from "../Menu";
import styles from "../RecipePage/RecipeTopBar.module.css";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

export type SharedRecipeActions = {
  /** Absent on the viewer's own. */
  onReport?: () => void;
  /** Absent for all but those who pick. */
  onFeature?: () => void;
  isFeatured: boolean;
};

export const SharedRecipeMenu = ({
  onReport,
  onFeature,
  isFeatured,
  defaultOpen,
  autoFocus,
}: DeferredMenuProps & SharedRecipeActions) => (
  <Menu modal={false} defaultOpen={defaultOpen}>
    <MenuTrigger>
      <button
        type="button"
        className={styles.iconButton}
        aria-label="More"
        autoFocus={autoFocus}
      >
        <DotsThreeIcon size={18} weight="bold" />
      </button>
    </MenuTrigger>
    <MenuContent align="end">
      {onFeature && (
        <MenuItem startIcon={<StarIcon size={16} />} onSelect={onFeature}>
          {isFeatured ? "Stop featuring" : "Feature"}
        </MenuItem>
      )}
      {onReport && (
        <MenuItem startIcon={<FlagIcon size={16} />} onSelect={onReport}>
          Report
        </MenuItem>
      )}
    </MenuContent>
  </Menu>
);
