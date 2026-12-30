import Link from "next/link";

import styles from "./LibraryHeading.module.css";
import { PageTitle } from "../Typography";

const PAGES = [
  { href: "/recipes", label: "Recipes", title: "Your recipes" },
  { href: "/collections", label: "Collections", title: "Collections" },
] as const;

/**
 * The page's name. Phones have no sidebar, so there it also leads between the
 * cook's recipes and their collections.
 */
export const LibraryHeading = ({
  current,
}: {
  current: (typeof PAGES)[number]["href"];
}) => (
  <div className={styles.heading}>
    <PageTitle as="h1" className={styles.title}>
      {PAGES.find(({ href }) => href === current)?.title}
    </PageTitle>
    <nav className={styles.pages} aria-label="Your library">
      {PAGES.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className={styles.page}
          aria-current={href === current ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  </div>
);
