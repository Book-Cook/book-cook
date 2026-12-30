import { useState } from "react";
import { useSession } from "next-auth/react";

import { useChangeCollection } from "src/clientToServer/fetch/collections";
import { collectionTitle } from "src/utils/collections";
import { useDraggedRecipe } from "src/utils/recipeDrag";
import { toast } from "src/utils/toast";

import { useIdleImport } from "../../hooks/useIdleImport";

const loadPanel = () =>
  import("./CollectionDropPanel").then((m) => m.CollectionDropPanel);
const loadNameSheet = () =>
  import("./CollectionNameSheet").then((m) => m.CollectionNameSheet);

/** While a recipe is dragged, the sidebar becomes the places to drop it. */
export const CollectionDrop = () => {
  const dragged = useDraggedRecipe();
  const [Panel] = useIdleImport(loadPanel);
  const [NameSheet] = useIdleImport(loadNameSheet);
  // The one a new collection is being made for.
  const [startWith, setStartWith] = useState<string>();
  const close = (): void => setStartWith(undefined);
  const viewer = useSession().data?.user?.id;
  const change = useChangeCollection();
  const create = (name: string): void => {
    close();
    if (viewer && startWith) {
      void change(viewer, { name, add: [startWith], remove: [] });
      toast.success(`Added to ${collectionTitle(name)}`);
    }
  };

  return (
    <>
      {dragged && Panel && <Panel recipe={dragged} onNew={setStartWith} />}
      {startWith && NameSheet && <NameSheet onClose={close} onSave={create} />}
    </>
  );
};
