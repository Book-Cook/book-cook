import { useRef } from "react";
import { CaretRightIcon } from "@phosphor-icons/react";

import styles from "./Groceries.module.css";
import {
  type GroceryPart,
  type GroceryRow,
  type GrocerySection,
  partOf,
} from "./groceryList";
import { GroceryRows } from "./GroceryRows";
import { useTapped } from "./useTapped";

const TUCKED: { part: GroceryPart; title: string; hint?: string }[] = [
  {
    part: "home",
    title: "In your pantry",
    hint: "Untick anything you need to buy.",
  },
  { part: "done", title: "Checked" },
];

type GroceryPartsProps = {
  isLoading: boolean;
  sections: GrocerySection[];
  onToggle: (row: GroceryRow, before?: GroceryRow) => void;
  onRemove: (row: GroceryRow) => void;
};

/** What is left to buy, by aisle, above what is at home and checked off. */
export const GroceryParts = ({
  isLoading,
  sections,
  onToggle,
  onRemove,
}: GroceryPartsProps) => {
  const list = useRef<HTMLDivElement>(null);
  const { tapped, tap, tidy } = useTapped(list);
  const shownIn = (row: GroceryRow): GroceryPart =>
    partOf(tapped.get(row.key) ?? row);
  const all = sections.flatMap(({ rows }) => rows);
  const toBuy = sections
    .map(({ aisle, rows }) => ({
      aisle,
      rows: rows.filter((row) => shownIn(row) === "buy"),
    }))
    .filter(({ rows }) => rows.length > 0);

  const toggle = (row: GroceryRow): void => {
    tap(row);
    onToggle(row, tapped.get(row.key));
  };

  return (
    <div ref={list} className={styles.sections} aria-busy={isLoading}>
      {all.some((row) => partOf(row) !== shownIn(row)) && (
        <button type="button" className={styles.tidy} onClick={tidy}>
          Tidy list
        </button>
      )}
      {toBuy.map(({ aisle, rows }) => (
        <section key={aisle}>
          <h2 className={styles.aisle}>{aisle}</h2>
          <GroceryRows rows={rows} onToggle={toggle} onRemove={onRemove} />
        </section>
      ))}
      {all.length > 0 && toBuy.length === 0 && (
        <p className={styles.note}>Nothing left to buy.</p>
      )}

      {TUCKED.map(({ part, title, hint }) => {
        const rows = all
          .filter((row) => shownIn(row) === part)
          .sort((a, b) => a.name.localeCompare(b.name));
        return (
          rows.length > 0 && (
            <details key={part} className={styles.tucked}>
              <summary className={styles.summary}>
                <CaretRightIcon
                  className={styles.caret}
                  size={16}
                  aria-hidden="true"
                />
                <span className={styles.tuckedTitle}>
                  {title} · {rows.length}
                </span>
                <span className={styles.preview} aria-hidden="true">
                  {rows.map(({ name }) => name).join(", ")}
                </span>
              </summary>
              {hint && <p className={styles.hint}>{hint}</p>}
              <GroceryRows rows={rows} onToggle={toggle} onRemove={onRemove} />
            </details>
          )
        );
      })}
    </div>
  );
};
