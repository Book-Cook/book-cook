import { useState } from "react";
import { CaretLeftIcon, DotsThreeIcon, PlusIcon } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { useChangeCollection } from "src/clientToServer/fetch/collections";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import { collectionTitle } from "src/utils/collections";
import { toast } from "src/utils/toast";
import styles from "./CollectionHeader.module.css";
import { Button } from "../Button";
import bar from "../RecipePage/RecipeTopBar.module.css";
import { PageTitle } from "../Typography";

import { useRecipeSort } from "../../context";
import { useDeferredMenu } from "../../hooks/useDeferredMenu";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadMenu = () => import("./CollectionMenu").then((m) => m.CollectionMenu);
const loadNameSheet = () =>
  import("./CollectionNameSheet").then((m) => m.CollectionNameSheet);

/** An open collection's name, and what can be done with it. */
export const CollectionHeader = ({
  name,
  onAdd,
}: {
  name: string;
  /** Absent while empty: the page itself offers it then. */
  onAdd?: () => void;
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const viewer = useSession().data?.user?.id;
  const change = useChangeCollection();
  const { sortOption, onSortOptionChange } = useRecipeSort();
  const { Menu, menuProps, triggerProps } = useDeferredMenu(loadMenu);
  const [NameSheet, requestNameSheet] = useIdleImport(loadNameSheet);
  const [isRenaming, setIsRenaming] = useState(false);

  const rename = (next: string): void => {
    setIsRenaming(false);
    if (viewer) {
      void change(viewer, { name: next, from: name, add: [], remove: [] });
      void router.replace({
        pathname: "/recipes",
        query: { collection: next },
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
      toast.error("Couldn't delete that collection. Try again.");
      return;
    }
    const inside = recipes
      .filter(({ owner, tags }) => owner === viewer && tags?.includes(name))
      .map(({ _id }) => _id);
    void router.replace("/collections");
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
      <div className={styles.heading}>
        <Link
          href="/collections"
          className={styles.back}
          aria-label="Collections"
        >
          <CaretLeftIcon size={18} weight="bold" />
        </Link>
        <PageTitle as="h1" className={styles.title}>
          {collectionTitle(name)}
        </PageTitle>
      </div>
      <div className={styles.controls}>
        {onAdd && (
          <Button
            variant="secondary"
            startIcon={<PlusIcon size={14} weight="bold" />}
            aria-label="Add recipes"
            onClick={onAdd}
          >
            Add
          </Button>
        )}
        {Menu ? (
          <Menu
            sort={sortOption}
            onSortChange={onSortOptionChange}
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
            aria-label="More"
            aria-haspopup="menu"
            {...triggerProps}
          >
            <DotsThreeIcon size={18} weight="bold" />
          </button>
        )}
      </div>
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
