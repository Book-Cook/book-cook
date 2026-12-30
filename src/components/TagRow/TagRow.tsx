import { useState } from "react";
import { SlidersHorizontalIcon, XIcon } from "@phosphor-icons/react";
import Link from "next/link";

import { collectionTitle } from "src/utils/collections";
import type { TagGroup } from "./AllTagsSheet";
import styles from "./TagRow.module.css";

import { useIdleImport } from "../../hooks/useIdleImport";

const loadSheet = () => import("./AllTagsSheet").then((m) => m.AllTagsSheet);

const TagLink = ({
  tag,
  href,
  isChosen,
  replace,
  onChoose,
}: {
  tag: string;
  href: string;
  isChosen: boolean;
  replace: boolean;
  onChoose?: () => void;
}) => (
  <Link
    href={href}
    shallow
    scroll={false}
    replace={replace}
    onClick={onChoose}
    className={styles.tag}
    aria-current={isChosen || undefined}
  >
    {collectionTitle(tag)}
    {isChosen && <XIcon size={12} weight="bold" aria-hidden />}
  </Link>
);

/**
 * Tags to narrow a list by, one row high: those chosen, then the best few. The
 * rest are a tap away.
 */
export const TagRow = ({
  chosen,
  suggested,
  groups,
  hrefOf,
  onChoose,
}: {
  chosen: string[];
  suggested: string[];
  /** Every tag there is, for a list of them all; absent until known. */
  groups?: TagGroup[];
  /** Where these being chosen leads. */
  hrefOf: (chosen: string[], changed: string) => string;
  onChoose?: (tag: string) => void;
}) => {
  const [Sheet, requestSheet] = useIdleImport(loadSheet);
  const [isOpen, setIsOpen] = useState(false);
  const toggled = (tag: string): string[] =>
    chosen.includes(tag)
      ? chosen.filter((other) => other !== tag)
      : [...chosen, tag];

  return (
    <nav className={styles.row} aria-label="Tags">
      {groups && (
        <button
          type="button"
          className={styles.tag}
          aria-haspopup="dialog"
          onClick={() => {
            requestSheet();
            setIsOpen(true);
          }}
        >
          <SlidersHorizontalIcon size={14} aria-hidden />
          All tags
        </button>
      )}
      {[...chosen, ...suggested.filter((tag) => !chosen.includes(tag))].map(
        (tag) => (
          <TagLink
            key={tag}
            tag={tag}
            href={hrefOf(toggled(tag), tag)}
            isChosen={chosen.includes(tag)}
            replace={chosen.length > 0}
            onChoose={() => onChoose?.(tag)}
          />
        ),
      )}
      {isOpen && Sheet && groups && (
        <Sheet
          groups={groups}
          chosen={chosen}
          hrefOf={(tag) => hrefOf(toggled(tag), tag)}
          onClose={() => setIsOpen(false)}
        />
      )}
    </nav>
  );
};
