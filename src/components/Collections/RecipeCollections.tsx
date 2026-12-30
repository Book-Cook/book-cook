import { useFileRecipe } from "src/clientToServer/fetch/collections";
import type { Recipe } from "src/clientToServer/types";
import { collectionTitle } from "src/utils/collections";
import { toast } from "src/utils/toast";
import { CollectionPicker } from "./CollectionPicker";

const described = (before: string[], after: string[]): string => {
  const added = after.filter((name) => !before.includes(name));
  const removed = before.filter((name) => !after.includes(name));
  if (added.length === 1 && removed.length === 0) {
    return `Added to ${collectionTitle(added[0])}`;
  }
  if (removed.length === 1 && added.length === 0) {
    return `Removed from ${collectionTitle(removed[0])}`;
  }
  return "Collections updated";
};

/** The picker for a saved recipe, wherever it is shown. */
export const RecipeCollections = ({
  recipe,
  onClose,
}: {
  recipe: Pick<Recipe, "_id" | "tags">;
  onClose: () => void;
}) => {
  const file = useFileRecipe();
  const before = recipe.tags ?? [];
  return (
    <CollectionPicker
      tags={before}
      onClose={(after) => {
        onClose();
        if (after) {
          void file(recipe, after);
          toast.undo(
            described(before, after),
            () => void file({ _id: recipe._id, tags: after }, before),
          );
        }
      }}
    />
  );
};
