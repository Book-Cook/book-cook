import * as React from "react";
import { PlusIcon } from "@phosphor-icons/react";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import {
  useChangeCollection,
  useCollections,
} from "src/clientToServer/fetch/collections";

import { Unauthorized } from "../../components";
import { Button } from "../../components/Button";
import { CollectionCard } from "../../components/Collections/CollectionCard";
import { LibraryHeading } from "../../components/Collections/LibraryHeading";
import { Spinner } from "../../components/Spinner";
import { Text } from "../../components/Text";
import listStyles from "../../components/VirtualizedRecipeList/VirtualizedRecipeList.module.css";
import { useIdleImport } from "../../hooks/useIdleImport";
import styles from "../../styles/Collections.module.css";

const loadNameSheet = () =>
  import("../../components/Collections/CollectionNameSheet").then(
    (module) => module.CollectionNameSheet,
  );

/** The cook's collections, most recently edited first. */
export default function Collections() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const change = useChangeCollection();
  const collections = useCollections();
  const [NameSheet, loadSheet] = useIdleImport(loadNameSheet);
  const [isAdding, setIsAdding] = React.useState(false);

  // Straight into it, to add recipes.
  const create = (name: string): void => {
    setIsAdding(false);
    if (session?.user?.id) {
      void change(session.user.id, { name, add: [], remove: [] });
      void router.push({ pathname: "/recipes", query: { collection: name } });
    }
  };

  if (status === "unauthenticated") {
    return <Unauthorized />;
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <LibraryHeading current="/collections" />
        <Button
          variant="secondary"
          startIcon={<PlusIcon size={14} weight="bold" />}
          aria-label="New collection"
          onClick={() => {
            loadSheet();
            setIsAdding(true);
          }}
        >
          New
        </Button>
      </div>
      {!collections ? (
        <Spinner />
      ) : collections.length === 0 ? (
        <div className={listStyles.emptyState}>
          <Text size={400} weight="semibold">
            No collections yet
          </Text>
          <Text size={300}>
            Group recipes however you like, such as weeknights or baking.
          </Text>
        </div>
      ) : (
        <div className={styles.grid}>
          {collections.map((collection) => (
            <CollectionCard key={collection.name} {...collection} />
          ))}
        </div>
      )}
      {isAdding && NameSheet && (
        <NameSheet onClose={() => setIsAdding(false)} onSave={create} />
      )}
    </div>
  );
}
