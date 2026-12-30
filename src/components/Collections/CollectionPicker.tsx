import { CheckIcon, PlusIcon } from "@phosphor-icons/react";

import { useCollections } from "src/clientToServer/fetch/collections";
import { collectionTitle } from "src/utils/collections";
import styles from "./CollectionPicker.module.css";
import { Sheet } from "../Sheet/Sheet";

/** Where a phone, which has no sidebar, changes which recipes are shown. */
export const CollectionPicker = ({
  open: opened,
  onClose,
  onPick,
  onNew,
}: {
  /** The collection being shown; absent for every recipe. */
  open?: string;
  onClose: () => void;
  onPick: (name?: string) => void;
  onNew: () => void;
}) => {
  const collections = useCollections() ?? [];
  const rows = [{ name: undefined, count: undefined }, ...collections];
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title="Show">
      <div>
        {rows.map(({ name, count }) => (
          <button
            key={name ?? ""}
            type="button"
            className={styles.row}
            aria-current={name === opened}
            onClick={() => onPick(name)}
          >
            <span className={styles.name}>
              {name ? collectionTitle(name) : "All your recipes"}
            </span>
            {name === opened && (
              <CheckIcon size={18} weight="bold" aria-hidden="true" />
            )}
            {count !== undefined && (
              <span className={styles.count}>{count}</span>
            )}
          </button>
        ))}
        <button type="button" className={styles.row} onClick={onNew}>
          <PlusIcon size={18} />
          <span className={styles.name}>New collection</span>
        </button>
      </div>
    </Sheet>
  );
};
