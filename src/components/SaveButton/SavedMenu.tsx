import { useState } from "react";
import {
  BookmarkSimpleIcon,
  BookOpenIcon,
  TagIcon,
} from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";

import { useRemoveSaved } from "src/clientToServer/fetch/community";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import { SavedTrigger } from "./SavedTrigger";
import { RecipeCollections } from "../Collections/RecipeCollections";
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
  // Only the recipes on the device say how it is tagged.
  const { data: recipes } = useQuery({
    ...recipeTextsQueryOptions,
    enabled: false,
  });
  const copy = recipes?.find(({ _id }) => _id === copyId);
  const [open, setOpen] = useState<"tags" | "remove">();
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
          {copy && (
            <MenuItem
              startIcon={<TagIcon size={16} />}
              onSelect={() => setOpen("tags")}
            >
              Tags
            </MenuItem>
          )}
          <MenuItem
            startIcon={<BookmarkSimpleIcon size={16} />}
            onSelect={() => setOpen("remove")}
          >
            Remove
          </MenuItem>
        </MenuContent>
      </Menu>
      {open === "tags" && copy && (
        <RecipeCollections recipe={copy} onClose={() => setOpen(undefined)} />
      )}
      <ConfirmDialog
        open={open === "remove"}
        onOpenChange={(isOpen) => !isOpen && setOpen(undefined)}
        title="Remove from your recipes?"
        description="Any changes you made to your copy are lost."
        confirmLabel="Remove"
        onConfirm={() => {
          setOpen(undefined);
          void remove(copyId);
        }}
      />
    </>
  );
};
