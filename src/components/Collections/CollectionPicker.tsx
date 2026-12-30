import { useRef, useState } from "react";
import { FolderIcon, PlusIcon } from "@phosphor-icons/react";

import { useCollections } from "src/clientToServer/fetch/collections";
import {
  collectionName,
  collectionTitle,
  MAX_COLLECTION_NAME,
} from "src/utils/collections";
import styles from "./picker.module.css";
import { PickerRow } from "./PickerRow";
import { Button } from "../Button";
import { Input } from "../Input";
import { PlanThumb } from "../Plan/PlanThumb";
import { Sheet } from "../Sheet/Sheet";

/** Ticks the collections one recipe is in. */
export const CollectionPicker = ({
  tags,
  onClose,
}: {
  /** Those it is in now. */
  tags: string[];
  /** With those it should be in, when that changed. */
  onClose: (tags?: string[]) => void;
}) => {
  const collections = useCollections();
  const [picked, setPicked] = useState(tags);
  const [made, setMade] = useState<string[]>([]);
  const [text, setText] = useState<string>();
  const nameRef = useRef<HTMLInputElement>(null);

  const listed = (collections ?? []).map(({ name }) => name);
  const names = [
    ...new Set([
      ...made,
      ...(collections ? tags.filter((tag) => !listed.includes(tag)) : tags),
      ...listed,
    ]),
  ];
  const isNaming =
    text !== undefined || (collections !== undefined && names.length === 0);

  const withTyped = (): string[] => {
    const name = collectionName(text ?? "");
    return name && !picked.includes(name) ? [...picked, name] : picked;
  };
  const create = (): void => {
    const name = collectionName(text ?? "");
    if (!name) {
      return;
    }
    setPicked(withTyped());
    if (!names.includes(name)) {
      setMade([name, ...made]);
    }
    setText(undefined);
  };
  const close = (next: string[]): void => {
    const isSame =
      next.length === tags.length && next.every((name) => tags.includes(name));
    onClose(isSame ? undefined : next);
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && close(picked)}
      title="Add to collection"
      initialFocus={isNaming ? nameRef : undefined}
    >
      <div className={styles.list}>
        {isNaming ? (
          <form
            className={styles.newForm}
            onSubmit={(event) => {
              event.preventDefault();
              create();
            }}
          >
            <Input
              ref={nameRef}
              size="lg"
              fullWidth
              autoFocus={text !== undefined}
              aria-label="New collection"
              placeholder="Name your collection"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={MAX_COLLECTION_NAME}
              value={text ?? ""}
              onChange={(event) => setText(event.target.value)}
            />
            <Button
              type="submit"
              variant="secondary"
              size="lg"
              disabled={!collectionName(text ?? "")}
            >
              Create
            </Button>
          </form>
        ) : (
          <button
            type="button"
            className={styles.option}
            onClick={() => setText("")}
          >
            <span className={styles.iconThumb}>
              <PlusIcon size={18} />
            </span>
            <span className={styles.title}>New collection</span>
          </button>
        )}
        {names.map((name) => {
          const cover = collections?.find((one) => one.name === name)
            ?.covers[0];
          return (
            <PickerRow
              key={name}
              label={collectionTitle(name)}
              thumb={
                cover ? (
                  <PlanThumb recipe={{ title: "", ...cover }} />
                ) : (
                  <span className={styles.iconThumb}>
                    <FolderIcon size={18} />
                  </span>
                )
              }
              isPicked={picked.includes(name)}
              onToggle={() =>
                setPicked(
                  picked.includes(name)
                    ? picked.filter((one) => one !== name)
                    : [...picked, name],
                )
              }
            />
          );
        })}
      </div>
      <div className={styles.actions}>
        <Button onClick={() => close(withTyped())}>Done</Button>
      </div>
    </Sheet>
  );
};
