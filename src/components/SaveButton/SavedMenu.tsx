import { useState } from "react";
import { BookmarkSimpleIcon, BookOpenIcon } from "@phosphor-icons/react";
import { useRouter } from "next/router";

import { useRemoveSaved } from "src/clientToServer/fetch/community";
import { SavedTrigger } from "./SavedTrigger";
import { ConfirmDialog } from "../ConfirmDialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../Menu";

import type { DeferredMenuProps } from "../../hooks/useDeferredMenu";

/** What can be done with a saved recipe, from wherever it was saved. */
export const SavedMenu = ({
  copyId,
  isIcon,
  className,
  defaultOpen,
  autoFocus,
}: DeferredMenuProps & {
  copyId: string;
  isIcon?: boolean;
  className?: string;
}) => {
  const router = useRouter();
  const remove = useRemoveSaved();
  const [isRemoving, setIsRemoving] = useState(false);
  return (
    <>
      <Menu modal={false} defaultOpen={defaultOpen}>
        <MenuTrigger>
          <SavedTrigger
            isIcon={isIcon}
            className={className}
            autoFocus={autoFocus}
          />
        </MenuTrigger>
        <MenuContent align={isIcon ? "end" : "start"}>
          <MenuItem
            startIcon={<BookOpenIcon size={16} />}
            onSelect={() => void router.push(`/recipes/${copyId}`)}
          >
            Open your copy
          </MenuItem>
          <MenuItem
            startIcon={<BookmarkSimpleIcon size={16} />}
            onSelect={() => setIsRemoving(true)}
          >
            Remove
          </MenuItem>
        </MenuContent>
      </Menu>
      <ConfirmDialog
        open={isRemoving}
        onOpenChange={setIsRemoving}
        title="Remove from your recipes?"
        description="Any changes you made to your copy are lost."
        confirmLabel="Remove"
        onConfirm={() => {
          setIsRemoving(false);
          void remove(copyId);
        }}
      />
    </>
  );
};
