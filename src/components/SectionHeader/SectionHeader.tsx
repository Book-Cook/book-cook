import Link from "next/link";

import styles from "./SectionHeader.module.css";

/** The name of part of a page, with a way to the rest of it. */
export const SectionHeader = ({
  name,
  moreHref,
  more = "See all",
  children,
}: {
  name: string;
  moreHref?: string;
  more?: string;
  /** Controls, after the link. */
  children?: React.ReactNode;
}) => (
  <div className={styles.header}>
    <h2 className={styles.name}>{name}</h2>
    {moreHref && (
      <Link
        href={moreHref}
        shallow
        className={styles.more}
        aria-label={`${more}: ${name}`}
      >
        {more}
      </Link>
    )}
    {children}
  </div>
);
