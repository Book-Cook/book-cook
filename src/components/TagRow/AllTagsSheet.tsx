import { useState } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { clsx } from "clsx";
import Link from "next/link";

import type { communityTagsQueryOptions } from "src/clientToServer/fetch/community";
import { collectionTitle } from "src/utils/collections";
import { groupTags } from "src/utils/communityTags";
import styles from "./TagRow.module.css";
import picker from "../Collections/picker.module.css";
import { SearchBox } from "../SearchBox";
import { Sheet } from "../Sheet/Sheet";

import { useSettled } from "../../hooks/useSettled";

export type TagGroup = { name?: string; tags: string[] };

/** Finds tags among more than could be listed. */
export type FindTags = (
  typed: string,
) => ReturnType<typeof communityTagsQueryOptions>;

/** Short enough to take in at a glance. */
const NEEDS_SEARCH = 15;

export const AllTagsSheet = ({
  groups = [],
  find,
  chosen,
  hrefOf,
  onClose,
}: {
  groups?: TagGroup[];
  find?: FindTags;
  chosen: string[];
  hrefOf: (tag: string) => string;
  onClose: () => void;
}) => {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const asked = useSettled(query);
  const { data: popular } = useQuery({
    ...(find?.("") ?? { queryKey: ["no tags"], queryFn: skipToken }),
  });
  const { data: found, isPlaceholderData } = useQuery({
    ...(find?.(asked) ?? { queryKey: ["no tags"], queryFn: skipToken }),
    enabled: Boolean(find) && asked.length > 1,
    // Those before stay until the next are here.
    placeholderData: (before) => (asked ? before : undefined),
  });
  const isFound = asked === query && Boolean(found) && !isPlaceholderData;
  const matching = (all: TagGroup[]): TagGroup[] =>
    all
      .map(({ name, tags }) => ({
        name,
        tags: tags.filter((tag) => tag.includes(query)),
      }))
      .filter(({ tags }) => tags.length > 0);
  const findable = (): TagGroup[] => {
    if (!query) {
      return groupTags(popular ?? []);
    }
    if (isFound) {
      return found?.length ? [{ tags: found }] : [];
    }
    // Those at hand that fit, until the rest are found.
    return matching([
      { tags: [...new Set([...(found ?? []), ...(popular ?? [])])] },
    ]);
  };
  const shown = find ? findable() : matching(groups);
  const isSettled = !find || (query ? isFound || query.length < 2 : popular);
  const count = groups.reduce((sum, { tags }) => sum + tags.length, 0);

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={find ? "Find a tag" : "All tags"}
      search={
        (find ?? count > NEEDS_SEARCH) && (
          <SearchBox
            placeholder={
              find ? "Any dish, cuisine or ingredient" : "Find a tag"
            }
            aria-label="Find a tag"
            value={search}
            onChange={(_event, value) => setSearch(value)}
            enterKeyHint="done"
          />
        )
      }
    >
      <div className={clsx(picker.groups, find && styles.finder)}>
        {shown.map(({ name, tags }) => (
          <section key={name ?? ""} aria-label={name}>
            {name && <h3 className={styles.groupName}>{name}</h3>}
            <div className={query ? styles.matches : styles.group}>
              {tags.map((tag) => (
                <Link
                  key={tag}
                  href={hrefOf(tag)}
                  shallow
                  replace={chosen.length > 0}
                  className={query ? styles.match : styles.tag}
                  aria-current={chosen.includes(tag) || undefined}
                  onClick={onClose}
                >
                  <span className={styles.tagName}>{collectionTitle(tag)}</span>
                </Link>
              ))}
            </div>
          </section>
        ))}
        {shown.length === 0 && isSettled && (
          <p className={picker.empty}>
            {query && (!find || isFound)
              ? "No tags match."
              : "Type to find a tag."}
          </p>
        )}
      </div>
    </Sheet>
  );
};
