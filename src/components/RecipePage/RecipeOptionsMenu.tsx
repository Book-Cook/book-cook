import { DotsThreeIcon } from "@phosphor-icons/react";

import styles from "./RecipeTopBar.module.css";
import { Menu, MenuContent, MenuDeleteItem, MenuTrigger } from "../Menu";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

type RecipeOptionsMenuProps = DeferredMenuProps & { onDelete: () => void };

export const RecipeOptionsMenu = ({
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
      <MenuDeleteItem onSelect={onDelete} />
    </MenuContent>
  </Menu>
);
