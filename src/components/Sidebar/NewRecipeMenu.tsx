import { useEffect, useRef, useState } from "react";
import { FileTextIcon, LinkIcon } from "@phosphor-icons/react";

import styles from "./AppSidebar.module.css";
import { SidebarIcon } from "./SidebarIcon";
import { SidebarItem } from "./SidebarItem";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../Menu";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

export type NewRecipeMenuProps = DeferredMenuProps & {
  onNewRecipe: () => void;
  onImportRecipe: () => void;
  onMenuOpenChange?: (open: boolean) => void;
};

export const NewRecipeMenu = ({
  onNewRecipe,
  onImportRecipe,
  onMenuOpenChange,
  defaultOpen = false,
  autoFocus = false,
}: NewRecipeMenuProps): React.ReactElement => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // Picking an item moves on (to a page or the import dialog), so focus
  // shouldn't jump back to this row. Escape still returns it.
  const pickedRef = useRef(false);

  const handleOpenChange = (nextOpen: boolean): void => {
    setOpen(nextOpen);
    onMenuOpenChange?.(nextOpen);
  };

  useEffect(() => {
    if (autoFocus || defaultOpen) {
      triggerRef.current?.focus({ preventScroll: true });
    }
    if (defaultOpen) {
      handleOpenChange(true);
    }
    // Runs once on mount, replaying what happened to the placeholder row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (action: () => void) => () => {
    pickedRef.current = true;
    action();
  };

  return (
    <Menu open={open} onOpenChange={handleOpenChange}>
      <MenuTrigger>
        <SidebarItem
          ref={triggerRef}
          icon={<SidebarIcon name="newRecipe" />}
          label="New recipe"
        />
      </MenuTrigger>
      <MenuContent
        align="start"
        finalFocus={() => {
          const picked = pickedRef.current;
          pickedRef.current = false;
          return !picked;
        }}
      >
        <MenuItem
          className={styles.menuItem}
          startIcon={<FileTextIcon size={16} />}
          onSelect={pick(onNewRecipe)}
        >
          Blank recipe
        </MenuItem>
        <MenuItem
          className={styles.menuItem}
          startIcon={<LinkIcon size={16} />}
          onSelect={pick(onImportRecipe)}
        >
          Import from link
        </MenuItem>
      </MenuContent>
    </Menu>
  );
};
