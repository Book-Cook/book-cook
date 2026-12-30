import { useState } from "react";

import { useDraggedRecipe } from "src/utils/recipeDrag";

import { useIdleImport } from "../../hooks/useIdleImport";

const loadPanel = () =>
  import("./CollectionDropPanel").then((m) => m.CollectionDropPanel);
const loadCollectionSheet = () =>
  import("./CollectionSheet").then((m) => m.CollectionSheet);

/** While a recipe is dragged, the sidebar becomes the places to drop it. */
export const CollectionDrop = () => {
  const dragged = useDraggedRecipe();
  const [Panel] = useIdleImport(loadPanel);
  const [CollectionSheet] = useIdleImport(loadCollectionSheet);
  // The one a new collection is being made for.
  const [startWith, setStartWith] = useState<string>();
  const close = (): void => setStartWith(undefined);

  return (
    <>
      {dragged && Panel && <Panel recipe={dragged} onNew={setStartWith} />}
      {startWith && CollectionSheet && (
        <CollectionSheet
          startWith={startWith}
          onClose={close}
          onSaved={close}
        />
      )}
    </>
  );
};
