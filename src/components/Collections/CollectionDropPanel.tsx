import { type DragEvent, useState } from "react";
import { CheckIcon, PlusIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import {
  useChangeCollection,
  useCollections,
} from "src/clientToServer/fetch/collections";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import { collectionTitle } from "src/utils/collections";
import { endRecipeDrag } from "src/utils/recipeDrag";
import { toast } from "src/utils/toast";
import styles from "./CollectionDropPanel.module.css";

const Target = ({
  onDrop,
  children,
}: {
  onDrop: () => void;
  children: React.ReactNode;
}) => {
  const [isOver, setIsOver] = useState(false);
  const accept = (event: DragEvent): void => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setIsOver(true);
  };
  return (
    <li
      className={styles.target}
      data-over={isOver || undefined}
      onDragEnter={accept}
      onDragOver={accept}
      onDragLeave={() => setIsOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        endRecipeDrag();
        onDrop();
      }}
    >
      {children}
    </li>
  );
};

export const CollectionDropPanel = ({
  recipe: { _id },
  onNew,
}: {
  recipe: { _id: string };
  onNew: (id: string) => void;
}) => {
  const viewer = useSession().data?.user?.id;
  const change = useChangeCollection();
  const collections = useCollections() ?? [];
  const { data: downloaded } = useQuery({
    ...recipeTextsQueryOptions,
    enabled: false,
  });
  const recipe = downloaded?.find((one) => one._id === _id);
  // Only a recipe's owner decides where it goes.
  if (!viewer || recipe?.owner !== viewer) {
    return null;
  }

  const add = (name: string): void => {
    if (recipe.tags?.includes(name)) {
      return;
    }
    void change(viewer, { name, add: [_id], remove: [] });
    toast.undo(
      `Added to ${collectionTitle(name)}`,
      () => void change(viewer, { name, add: [], remove: [_id] }),
    );
  };

  return (
    <div className={styles.panel}>
      <h2 className={styles.heading}>Add to a collection</h2>
      <ul className={styles.targets}>
        {collections.map(({ name }) => (
          <Target key={name} onDrop={() => add(name)}>
            <span className={styles.name}>{collectionTitle(name)}</span>
            {recipe.tags?.includes(name) && (
              <CheckIcon size={14} weight="bold" aria-label="Already in it" />
            )}
          </Target>
        ))}
        <Target onDrop={() => onNew(_id)}>
          <PlusIcon size={14} weight="bold" aria-hidden="true" />
          <span className={styles.name}>New collection</span>
        </Target>
      </ul>
    </div>
  );
};
