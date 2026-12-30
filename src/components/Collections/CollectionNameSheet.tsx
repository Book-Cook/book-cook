import { useRef, useState } from "react";

import { useCollections } from "src/clientToServer/fetch/collections";
import {
  collectionName,
  collectionTitle,
  MAX_COLLECTION_NAME,
} from "src/utils/collections";
import styles from "./picker.module.css";
import { Button } from "../Button";
import { Input } from "../Input";
import { Sheet } from "../Sheet/Sheet";

/** Names a new collection, or renames one. */
export const CollectionNameSheet = ({
  name: current,
  onClose,
  onSave,
}: {
  /** The collection to rename; absent for a new one. */
  name?: string;
  onClose: () => void;
  onSave: (name: string) => void;
}) => {
  const [text, setText] = useState(current ? collectionTitle(current) : "");
  const nameRef = useRef<HTMLInputElement>(null);
  const collections = useCollections();
  const name = collectionName(text);
  const isTaken =
    name !== current && Boolean(collections?.some((one) => one.name === name));

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={current ? "Rename collection" : "New collection"}
      initialFocus={nameRef}
    >
      <form
        className={styles.nameForm}
        onSubmit={(event) => {
          event.preventDefault();
          if (!name || isTaken) {
            return;
          }
          // A name left alone stays exactly as it was stored.
          if (current && text === collectionTitle(current)) {
            onClose();
          } else {
            onSave(name);
          }
        }}
      >
        <Input
          ref={nameRef}
          size="lg"
          fullWidth
          aria-label="Name"
          placeholder="Weeknights, baking, Mum's…"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={MAX_COLLECTION_NAME}
          value={text}
          onChange={(event) => setText(event.target.value)}
          error={isTaken ? "You already have that collection." : undefined}
        />
        <Button type="submit" disabled={!name || isTaken}>
          {current ? "Save" : "Create"}
        </Button>
      </form>
    </Sheet>
  );
};
