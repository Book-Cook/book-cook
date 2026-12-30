import { useState } from "react";
import { PlusIcon } from "@phosphor-icons/react";
import { useRouter } from "next/router";

import { useCollections } from "src/clientToServer/fetch/collections";
import { collectionTitle } from "src/utils/collections";
import styles from "./SidebarCollections.module.css";
import { SidebarItem } from "./SidebarItem";

import { useIdleImport } from "../../hooks/useIdleImport";

const loadCollectionSheet = () =>
  import("../Collections/CollectionSheet").then((m) => m.CollectionSheet);

/** With only a few more than this, they are all shown. */
const SHOWN_AT_FIRST = 8;

/** The cook's collections by name, for getting to one from anywhere. */
export const SidebarCollections = () => {
  const router = useRouter();
  const collections = useCollections() ?? [];
  const [showAll, setShowAll] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [CollectionSheet, loadSheet] = useIdleImport(loadCollectionSheet);

  const open = (name: string): void => {
    void router.push({ pathname: "/recipes", query: { collection: name } });
  };
  const hasMore = collections.length > SHOWN_AT_FIRST + 2;

  return (
    <section
      className={styles.collections}
      aria-label="Collections"
      data-sidebar-collapsible="true"
    >
      <div className={styles.heading}>
        <h2 className={styles.title}>Collections</h2>
        <button
          type="button"
          className={styles.add}
          aria-label="New collection"
          title="New collection"
          onClick={() => {
            loadSheet();
            setIsAdding(true);
          }}
        >
          <PlusIcon size={14} />
        </button>
      </div>
      <div className={styles.list}>
        {(hasMore && !showAll
          ? collections.slice(0, SHOWN_AT_FIRST)
          : collections
        ).map(({ name }) => (
          <SidebarItem
            key={name}
            className={styles.row}
            icon={null}
            label={collectionTitle(name)}
            active={
              router.pathname === "/recipes" && router.query.collection === name
            }
            onClick={() => open(name)}
          />
        ))}
        {hasMore && (
          <button
            type="button"
            className={styles.more}
            aria-expanded={showAll}
            onClick={() => setShowAll((shown) => !shown)}
          >
            {showAll ? "Show less" : "Show all"}
          </button>
        )}
      </div>
      {isAdding && CollectionSheet && (
        <CollectionSheet
          onClose={() => setIsAdding(false)}
          onSaved={(name) => {
            setIsAdding(false);
            if (name) {
              open(name);
            }
          }}
        />
      )}
    </section>
  );
};
