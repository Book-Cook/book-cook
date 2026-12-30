import { useEffect, useRef, useState } from "react";
import { FileTextIcon, LinkIcon } from "@phosphor-icons/react";

import type { MenuRowProps } from "./LazyMenuRow";
import { SidebarIcon } from "./SidebarIcon";
import { SidebarItem } from "./SidebarItem";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../Menu";

export type NewRecipeMenuProps = MenuRowProps & {
  onNewRecipe: () => void;
  onImportRecipe: () => void;
};

export const NewRecipeMenu = ({
  onNewRecipe,
  onImportRecipe,
  defaultOpen = false,
  autoFocus = false,
  iconOnly,
  className,
}: NewRecipeMenuProps): React.ReactElement => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  // Picking an item moves on (to a page or the import dialog), so focus
  // shouldn't jump back to this row. Escape still returns it.
  const pickedRef = useRef(false);

  useEffect(() => {
    if (autoFocus || defaultOpen) {
      triggerRef.current?.focus({ preventScroll: true });
    }
    if (defaultOpen) {
      setOpen(true);
    }
    // Runs once on mount, replaying what happened to the placeholder row.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (action: () => void) => () => {
    pickedRef.current = true;
    action();
  };

  return (
    <Menu open={open} onOpenChange={setOpen}>
      <MenuTrigger>
        <SidebarItem
          ref={triggerRef}
          icon={<SidebarIcon name="newRecipe" size={iconOnly ? 20 : 16} />}
          label="New recipe"
          iconOnly={iconOnly}
          className={className}
        />
      </MenuTrigger>
      <MenuContent
        align={iconOnly ? "end" : "start"}
        finalFocus={() => {
          const picked = pickedRef.current;
          pickedRef.current = false;
          return !picked;
        }}
      >
        <MenuItem startIcon={<FileTextIcon />} onSelect={pick(onNewRecipe)}>
          Blank recipe
        </MenuItem>
        <MenuItem startIcon={<LinkIcon />} onSelect={pick(onImportRecipe)}>
          Import from link
        </MenuItem>
      </MenuContent>
    </Menu>
  );
};
