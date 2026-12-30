import { useState } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import Link, { type LinkProps } from "next/link";

import { collectionTitle } from "src/utils/collections";
import styles from "./TagRow.module.css";
import picker from "../Collections/picker.module.css";
import { SearchBox } from "../SearchBox";
import { Sheet } from "../Sheet/Sheet";

export type TagGroup = { name?: string; tags: string[] };

/** Short enough to take in at a glance. */
const NEEDS_SEARCH = 15;

export const AllTagsSheet = ({
  groups,
  chosen,
  hrefOf,
  onClose,
}: {
  groups: TagGroup[];
  chosen: string[];
  hrefOf: (tag: string) => LinkProps["href"];
  onClose: () => void;
}) => {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const shown = groups
    .map(({ name, tags }) => ({
      name,
      tags: tags.filter((tag) => tag.includes(query)),
    }))
    .filter(({ tags }) => tags.length > 0);
  const count = groups.reduce((sum, { tags }) => sum + tags.length, 0);

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="All tags"
      search={
        count > NEEDS_SEARCH && (
          <SearchBox
            placeholder="Find a tag"
            aria-label="Find a tag"
            value={search}
            onChange={(_event, value) => setSearch(value)}
            contentBefore={<MagnifyingGlassIcon size={16} />}
            enterKeyHint="done"
          />
        )
      }
    >
      <div className={picker.groups}>
        {shown.map(({ name, tags }) => (
          <section key={name ?? ""} aria-label={name}>
            {name && <h3 className={styles.groupName}>{name}</h3>}
            <div className={styles.group}>
              {tags.map((tag) => (
                <Link
                  key={tag}
                  href={hrefOf(tag)}
                  shallow
                  replace={chosen.length > 0}
                  className={styles.tag}
                  aria-current={chosen.includes(tag) || undefined}
                  onClick={onClose}
                >
                  {collectionTitle(tag)}
                </Link>
              ))}
            </div>
          </section>
        ))}
        {shown.length === 0 && <p className={picker.empty}>No tags match.</p>}
      </div>
    </Sheet>
  );
};
