import { DotsThreeIcon, FlagIcon } from "@phosphor-icons/react";

import { Menu, MenuContent, MenuItem, MenuTrigger } from "../Menu";
import styles from "../RecipePage/RecipeTopBar.module.css";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

export const ReportMenu = ({
  onReport,
  defaultOpen,
  autoFocus,
}: DeferredMenuProps & { onReport: () => void }) => (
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
      <MenuItem startIcon={<FlagIcon size={16} />} onSelect={onReport}>
        Report
      </MenuItem>
    </MenuContent>
  </Menu>
);
