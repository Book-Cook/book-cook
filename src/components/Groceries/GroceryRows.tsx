import { CheckIcon, XIcon } from "@phosphor-icons/react";

import styles from "./Groceries.module.css";
import { type GroceryRow, partOf } from "./groceryList";

/** Things to buy, each ticked off with a tap. */
export const GroceryRows = ({
  rows,
  onToggle,
  onRemove,
}: {
  rows: GroceryRow[];
  onToggle: (row: GroceryRow) => void;
  onRemove: (row: GroceryRow) => void;
}) => (
  <ul className={styles.rows}>
    {rows.map((row) => (
      <li key={row.key} className={styles.item}>
        <button
          type="button"
          role="checkbox"
          aria-checked={partOf(row) !== "buy"}
          className={styles.row}
          onClick={() => onToggle(row)}
        >
          <span className={styles.check} aria-hidden="true">
            {partOf(row) !== "buy" && <CheckIcon size={14} weight="bold" />}
          </span>
          <span className={styles.name}>{row.name}</span>
          {row.amount && <span className={styles.amount}>{row.amount}</span>}
        </button>
        {row.typed.length > 0 && (
          <button
            type="button"
            className={styles.remove}
            aria-label={`Remove ${row.name}`}
            onClick={() => onRemove(row)}
          >
            <XIcon size={16} />
          </button>
        )}
      </li>
    ))}
  </ul>
);
