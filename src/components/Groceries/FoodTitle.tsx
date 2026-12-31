import Link from "next/link";

import styles from "./Groceries.module.css";
import { PantryDue } from "../Pantry/PantryDue";
import { PageTitle } from "../Typography";

const PAGES = [
  { href: "/groceries", name: "Groceries" },
  { href: "/pantry", name: "Pantry" },
] as const;

/** The page's title; on a phone, the way to the other of the two as well. */
export const FoodTitle = ({
  page,
}: {
  page: (typeof PAGES)[number]["name"];
}) => (
  <div className={styles.titles}>
    {PAGES.map(({ href, name }) =>
      name === page ? (
        <PageTitle key={name} className={styles.title}>
          {name}
        </PageTitle>
      ) : (
        <Link key={name} href={href} className={styles.otherTitle}>
          {name}
          {name === "Pantry" && <PantryDue asDot />}
        </Link>
      ),
    )}
  </div>
);
