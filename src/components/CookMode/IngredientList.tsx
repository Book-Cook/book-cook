import { CheckIcon } from "@phosphor-icons/react";

import styles from "./CookMode.module.css";
import { scaleLine, splitAmount } from "./recipe/quantity";
import type { CookIngredient } from "./recipe/readCookRecipe";

type IngredientRowProps = {
  ingredient: CookIngredient;
  scale: number;
  checked: boolean;
  onToggle: () => void;
  /** Shown under the line, such as which other steps also use it. */
  note?: string;
};

/** One line, amount first in its own column so "how much" reads at a glance. */
export const IngredientRow = ({
  ingredient,
  scale,
  checked,
  onToggle,
  note,
}: IngredientRowProps) => {
  const { amount, alt, rest } = splitAmount(scaleLine(ingredient.text, scale));
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        className={styles.ingredient}
        onClick={onToggle}
      >
        <span className={styles.check} aria-hidden="true">
          {checked && <CheckIcon size={14} weight="bold" />}
        </span>
        <span className={styles.amount}>
          {amount}
          {alt && (
            <span className={styles.amountAlt}>{scaleLine(alt, scale)}</span>
          )}
        </span>
        <span className={styles.ingredientText}>
          <span className={styles.ingredientName}>{rest}</span>
          {note && <span className={styles.ingredientNote}>{note}</span>}
        </span>
      </button>
    </li>
  );
};

type IngredientListProps = {
  ingredients: CookIngredient[];
  scale: number;
  checked: number[];
  onToggle: (index: number) => void;
};

/** The whole list, under its group names ("For the sauce"). */
export const IngredientList = ({
  ingredients,
  scale,
  checked,
  onToggle,
}: IngredientListProps) => {
  const groups: { name?: string; items: number[] }[] = [];
  ingredients.forEach((ingredient, index) => {
    const last = groups[groups.length - 1];
    if (last && last.name === ingredient.group) {
      last.items.push(index);
    } else {
      groups.push({ name: ingredient.group, items: [index] });
    }
  });

  return (
    <div className={styles.groups}>
      {groups.map((group, at) => (
        <section key={at}>
          {group.name && <h3 className={styles.groupName}>{group.name}</h3>}
          <ul className={styles.ingredients}>
            {group.items.map((index) => (
              <IngredientRow
                key={index}
                ingredient={ingredients[index]}
                scale={scale}
                checked={checked.includes(index)}
                onToggle={() => onToggle(index)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

const SCALES = [0.5, 1, 2, 3];

export const ScaleControl = ({
  scale,
  onChange,
}: {
  scale: number;
  onChange: (scale: number) => void;
}) => (
  <div className={styles.scale} role="group" aria-label="Recipe size">
    {SCALES.map((value) => (
      <button
        key={value}
        type="button"
        className={styles.scaleOption}
        aria-pressed={value === scale}
        onClick={() => onChange(value)}
      >
        {value === 0.5 ? "½" : value}×
      </button>
    ))}
  </div>
);
