import { useState } from "react";
import { PlusIcon } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";

import { type Collection, collectionTitle } from "src/utils/collections";
import styles from "./Collections.module.css";
import { COVER_WIDTH, EARLY_SHELF_ATTRIBUTE } from "./earlyShelf";

import { isOwnImage } from "../../utils/isOwnImage";

/** More than this rarely fit in one row. */
const ROW_LENGTH = 5;

const earlyClasses = JSON.stringify({
  tile: styles.tile,
  cover: styles.cover,
  coverImage: styles.coverImage,
  collectionName: styles.name,
  collectionCount: styles.count,
});

const CollectionTile = ({
  collection: { name, count, emoji, imageURL },
}: {
  collection: Collection;
}) => {
  const [broken, setBroken] = useState<string>();
  return (
    <Link
      href={{ pathname: "/recipes", query: { collection: name } }}
      className={styles.tile}
    >
      <span className={styles.cover} aria-hidden="true">
        {imageURL && broken !== imageURL ? (
          <Image
            src={imageURL}
            alt=""
            width={COVER_WIDTH}
            height={COVER_WIDTH}
            loading="eager"
            draggable={false}
            className={styles.coverImage}
            unoptimized={!isOwnImage(imageURL)}
            referrerPolicy="no-referrer"
            onError={() => setBroken(imageURL)}
          />
        ) : (
          (emoji ?? "") || "🍲"
        )}
      </span>
      <span className={styles.name}>{collectionTitle(name)}</span>
      <span className={styles.count}>{count}</span>
    </Link>
  );
};

/** The cook's collections in one row, ahead of all their recipes. */
export const Collections = ({
  collections,
  onNew,
}: {
  /** Undefined until known. */
  collections?: Collection[];
  onNew: () => void;
}) => {
  const [showAll, setShowAll] = useState(false);
  return (
    <section>
      <div className={styles.heading}>
        <h2 className={styles.title}>Collections</h2>
        <button
          type="button"
          className={styles.add}
          aria-label="New collection"
          title="New collection"
          onClick={onNew}
        >
          <PlusIcon size={16} />
        </button>
        {(collections?.length ?? 0) > ROW_LENGTH && (
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={showAll}
            onClick={() => setShowAll((shown) => !shown)}
          >
            {showAll ? "Show less" : "See all"}
          </button>
        )}
      </div>
      {collections ? (
        <div
          key="known"
          className={styles.shelf}
          data-all={showAll || undefined}
        >
          {collections.map((collection) => (
            <CollectionTile key={collection.name} collection={collection} />
          ))}
          {collections.length === 0 && (
            <button type="button" className={styles.first} onClick={onNew}>
              Group recipes, like Weeknights or Baking
            </button>
          )}
        </div>
      ) : (
        <div
          key="early"
          className={styles.shelf}
          {...{ [EARLY_SHELF_ATTRIBUTE]: earlyClasses }}
          suppressHydrationWarning
          // Always empty; it tells React to leave the contents alone.
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: "" }}
        />
      )}
    </section>
  );
};
