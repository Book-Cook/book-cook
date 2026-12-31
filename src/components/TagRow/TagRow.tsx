import { useState } from "react";
import { SlidersHorizontalIcon, XIcon } from "@phosphor-icons/react";
import { clsx } from "clsx";
import Link from "next/link";

import { collectionTitle } from "src/utils/collections";
import type { FindTags, TagGroup } from "./AllTagsSheet";
import styles from "./TagRow.module.css";

import { useIdleImport } from "../../hooks/useIdleImport";

const loadSheet = () => import("./AllTagsSheet").then((m) => m.AllTagsSheet);

const TagLink = ({
  tag,
  href,
  isChosen,
  replace,
}: {
  tag: string;
  href: string;
  isChosen: boolean;
  replace: boolean;
}) => (
  <Link
    href={href}
    shallow
    scroll={false}
    replace={replace}
    className={styles.tag}
    aria-current={isChosen || undefined}
  >
    <span className={styles.tagName}>{collectionTitle(tag)}</span>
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
  isNarrowing = chosen.length > 0,
  groups,
  find,
  hrefOf,
}: {
  chosen: string[];
  suggested: string[];
  /** Whether the suggested ones cut a list down, rather than open one. */
  isNarrowing?: boolean;
  /** Every tag there is; absent until known. */
  groups?: TagGroup[];
  /** Finds them instead, where there are too many to list. */
  find?: FindTags;
  /** Where these being chosen leads. */
  hrefOf: (chosen: string[]) => string;
}) => {
  const [Sheet, requestSheet] = useIdleImport(loadSheet);
  const [isOpen, setIsOpen] = useState(false);
  const toggled = (tag: string): string[] =>
    chosen.includes(tag)
      ? chosen.filter((other) => other !== tag)
      : [...chosen, tag];

  const others = suggested.filter((tag) => !chosen.includes(tag));
  const link = (tag: string): React.ReactElement => (
    <TagLink
      key={tag}
      tag={tag}
      href={hrefOf(toggled(tag))}
      isChosen={chosen.includes(tag)}
      replace={chosen.length > 0}
    />
  );

  return (
    <nav className={styles.row} aria-label="Tags">
      {(groups ?? find) && (
        <button
          type="button"
          className={clsx(styles.tag, styles.all)}
          aria-haspopup="dialog"
          onClick={() => {
            requestSheet();
            setIsOpen(true);
          }}
        >
          <SlidersHorizontalIcon className={styles.allIcon} aria-hidden />
          <span className={styles.allName}>
            {find ? "More tags" : "All tags"}
          </span>
        </button>
      )}
      {chosen.map(link)}
      {isNarrowing && others.length > 0 && (
        <span className={styles.label}>
          <span className={styles.labelText}>Narrow by</span>
        </span>
      )}
      {others.map(link)}
      {isOpen && Sheet && (
        <Sheet
          groups={groups}
          find={find}
          chosen={chosen}
          hrefOf={(tag) => hrefOf(toggled(tag))}
          onClose={() => setIsOpen(false)}
        />
      )}
    </nav>
  );
};
