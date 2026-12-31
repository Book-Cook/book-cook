import { useState } from "react";
import { PlusIcon } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";

import { isOwnImage } from "src/utils/isOwnImage";
import styles from "./WeekStrip.module.css";
import {
  isRecipeItem,
  type PlanDay,
  type PlannedRecipe,
} from "../Plan/planApi";
import { addDays, formatDay } from "../Plan/planDates";

const DAYS = [0, 1, 2, 3, 4, 5, 6];

const DayPhoto = ({ recipe }: { recipe: PlannedRecipe }) => {
  const [broken, setBroken] = useState<string>();
  const { imageURL, emoji } = recipe;
  return imageURL && imageURL !== broken ? (
    <Image
      src={imageURL}
      alt=""
      fill
      sizes="(max-width: 640px) 50px, 150px"
      className={styles.image}
      unoptimized={!isOwnImage(imageURL)}
      referrerPolicy="no-referrer"
      onError={() => setBroken(imageURL)}
    />
  ) : (
    <span aria-hidden="true">{(emoji ?? "") || "🍲"}</span>
  );
};

/** The next seven days, each with what is planned for it. */
export const WeekStrip = ({ now, days }: { now: string; days?: PlanDay[] }) => (
  <ul className={styles.week}>
    {DAYS.map((offset) => {
      const date = addDays(now, offset);
      const items = days?.find((day) => day.date === date)?.items ?? [];
      const meals = items.flatMap((item) =>
        isRecipeItem(item) && item.recipe ? [item.recipe] : [],
      );
      const [first] = meals;
      const names = items.flatMap((item) =>
        isRecipeItem(item) ? (item.recipe?.title ?? []) : item.note,
      );
      return (
        <li key={offset} className={styles.day}>
          <Link
            href="/plan"
            className={styles.link}
            aria-label={`${formatDay(date, { weekday: "long", month: "long", day: "numeric" })}: ${names.join(", ") || "nothing planned"}`}
          >
            <span
              className={styles.date}
              data-today={offset === 0 || undefined}
            >
              <span>{formatDay(date, { weekday: "short" })}</span>
              <span className={styles.number}>
                {formatDay(date, { day: "numeric" })}
              </span>
            </span>
            <span
              className={styles.photo}
              data-empty={names.length === 0 || undefined}
            >
              {first ? (
                <DayPhoto recipe={first} />
              ) : names.length > 0 ? (
                <span aria-hidden="true">📝</span>
              ) : (
                days && <PlusIcon size={16} />
              )}
              {meals.length > 1 && (
                <span className={styles.count}>{`+${meals.length - 1}`}</span>
              )}
            </span>
            <span className={styles.name}>{names[0]}</span>
          </Link>
        </li>
      );
    })}
  </ul>
);
