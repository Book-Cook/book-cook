import { useState } from "react";
import { useSession } from "next-auth/react";

import type { PantryItem } from "src/utils/groceryOps";
import styles from "./CookMode.module.css";
import { recipePurchases } from "../Groceries/groceryList";
import { useGroceries } from "../Groceries/useGroceries";

/** The recipe's foods that are in the pantry, to tap when one ran out. */
export const UsedUp = ({ markdown }: { markdown: string }) => {
  const signedIn = useSession().status === "authenticated";
  const { data, change } = useGroceries(signedIn);
  // Kept on screen, so a wrong tap can be taken back.
  const [gone, setGone] = useState<PantryItem[]>([]);

  const needed = new Set(recipePurchases(markdown).map(({ key }) => key));
  const isGone = (food: string) => gone.some((item) => item.food === food);
  const items = [
    ...(data?.pantry ?? []).filter(
      ({ food }) => needed.has(food) && !isGone(food),
    ),
    ...gone,
  ].sort((a, b) => a.name.localeCompare(b.name));
  if (items.length === 0) {
    return null;
  }

  const toggle = (item: PantryItem) => {
    const { food, name, from, at } = item;
    if (isGone(food)) {
      setGone(gone.filter((other) => other.food !== food));
      change({ type: "stock", items: [{ food, name, from, at }] });
    } else {
      setGone([...gone, item]);
      change({ type: "use", foods: [food] });
    }
  };

  return (
    <section className={styles.usedUp} aria-label="Used up">
      <h2 className={styles.sectionLabel}>Anything used up?</h2>
      <div className={styles.usedUpItems}>
        {items.map((item) => (
          <button
            key={item.food}
            type="button"
            className={styles.usedUpItem}
            aria-pressed={isGone(item.food)}
            onClick={() => toggle(item)}
          >
            {item.name}
          </button>
        ))}
      </div>
    </section>
  );
};
