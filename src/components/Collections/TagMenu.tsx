import { useState } from "react";
import { DotsThreeIcon } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { useChangeCollection } from "src/clientToServer/fetch/collections";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import { collectionTitle } from "src/utils/collections";
import { toast } from "src/utils/toast";
import bar from "../RecipePage/RecipeTopBar.module.css";

import { useDeferredMenu } from "../../hooks/useDeferredMenu";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadMenu = () => import("./TagMenuContent").then((m) => m.TagMenuContent);
const loadNameSheet = () =>
  import("./CollectionNameSheet").then((m) => m.CollectionNameSheet);

/** What can be done with the tag the library is narrowed to. */
export const TagMenu = ({
  name,
  onAdd,
}: {
  name: string;
  onAdd: () => void;
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const viewer = useSession().data?.user?.id;
  const change = useChangeCollection();
  const { Menu, menuProps, triggerProps } = useDeferredMenu(loadMenu);
  const [NameSheet, requestNameSheet] = useIdleImport(loadNameSheet);
  const [isRenaming, setIsRenaming] = useState(false);

  const rename = (next: string): void => {
    setIsRenaming(false);
    if (viewer) {
      void change(viewer, { name: next, from: name, add: [], remove: [] });
      void router.replace({
        pathname: "/recipes",
        query: { tag: next },
      });
    }
  };

  const remove = async (): Promise<void> => {
    if (!viewer) {
      return;
    }
    // What was in it, so that it can be put back.
    const recipes = await queryClient
      .ensureQueryData(recipeTextsQueryOptions)
      .catch(() => undefined);
    if (!recipes) {
      toast.error("Couldn't delete that tag. Try again.");
      return;
    }
    const inside = recipes
      .filter(({ owner, tags }) => owner === viewer && tags?.includes(name))
      .map(({ _id }) => _id);
    void router.replace("/recipes");
    const deleted = change(viewer, {
      name,
      add: [],
      remove: [],
      isDeleted: true,
    });
    toast.undo(
      `Deleted ${collectionTitle(name)}. Its recipes are still yours.`,
      () =>
        void deleted.then(() =>
          change(viewer, { name, add: inside, remove: [] }),
        ),
    );
  };

  return (
    <>
      {Menu ? (
        <Menu
          onAdd={onAdd}
          onRename={() => {
            requestNameSheet();
            setIsRenaming(true);
          }}
          onDelete={() => void remove()}
          {...menuProps}
        />
      ) : (
        <button
          type="button"
          className={bar.iconButton}
          aria-label="Edit tag"
          aria-haspopup="menu"
          {...triggerProps}
        >
          <DotsThreeIcon size={18} weight="bold" />
        </button>
      )}
      {isRenaming && NameSheet && (
        <NameSheet
          name={name}
          onClose={() => setIsRenaming(false)}
          onSave={rename}
        />
      )}
    </>
  );
};
