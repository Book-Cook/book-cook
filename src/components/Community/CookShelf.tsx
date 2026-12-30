import Link from "next/link";

import type { Cook } from "src/clientToServer/types/recipes.types";
import styles from "./RecipeShelf.module.css";
import { ShelfRow } from "./ShelfRow";
import { Avatar } from "../Avatar";

export const CookShelf = ({ cooks }: { cooks: Cook[] }) => (
  <ShelfRow name="Cooks to follow">
    {cooks.map(({ id, name }) => (
      <Link key={id} href={`/cooks/${id}`} className={styles.cook}>
        <Avatar name={name} size="lg" className={styles.face} />
        <span className={styles.cookName}>{name}</span>
      </Link>
    ))}
  </ShelfRow>
);
