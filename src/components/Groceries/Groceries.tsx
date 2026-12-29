import { useState } from "react";
import { CheckIcon, PlusIcon, XIcon } from "@phosphor-icons/react";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSession } from "next-auth/react";

import { MAX_ITEM_LENGTH } from "src/utils/groceryOps";
import styles from "./Groceries.module.css";
import { groceryList, type GroceryRow, recipePurchases } from "./groceryList";
import { useGroceries } from "./useGroceries";
import { isRecipeItem, newItemId } from "../Plan/planApi";
import { addDays, fromIsoDate, weekStartOf } from "../Plan/planDates";
import { usePlanRange } from "../Plan/usePlan";
import { useToday } from "../Plan/useToday";
import { useWeek, WeekNav } from "../Plan/WeekNav";
import { PageTitle } from "../Typography";

import {
  recipeQueryOptions,
  recipeTextsQueryOptions,
} from "../../clientToServer/fetch/recipeTexts";
import { useHydrated } from "../../hooks/useHydrated";

const RECIPE_STALE_MS = 5 * 60 * 1000;
const MAX_PASTED = 50;

/** A pasted list is one item per line, without its bullets or check boxes. */
const itemsIn = (text: string): string[] =>
  text
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s*(?:[-*•◦▪☐☑✓]\s*)+(?:\[[ x]?\]\s*)?/i, "")
        .trim()
        .slice(0, MAX_ITEM_LENGTH),
    )
    .filter(Boolean)
    .slice(0, MAX_PASTED);

const AddItem = ({ onAdd }: { onAdd: (items: string[]) => void }) => {
  const [text, setText] = useState("");
  return (
    <form
      className={styles.add}
      onSubmit={(event) => {
        event.preventDefault();
        onAdd(itemsIn(text));
        setText("");
      }}
    >
      <PlusIcon size={18} aria-hidden="true" />
      <input
        className={styles.addInput}
        aria-label="Add an item"
        placeholder="Add an item"
        autoComplete="off"
        enterKeyHint="done"
        maxLength={MAX_ITEM_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onPaste={(event) => {
          const items = itemsIn(event.clipboardData.getData("text/plain"));
          if (items.length > 1) {
            event.preventDefault();
            onAdd(items);
          }
        }}
      />
    </form>
  );
};

const Row = ({
  row,
  onToggle,
  onRemove,
}: {
  row: GroceryRow;
  onToggle: () => void;
  onRemove: () => void;
}) => (
  <li className={styles.item}>
    <button
      type="button"
      role="checkbox"
      aria-checked={row.done}
      className={styles.row}
      onClick={onToggle}
    >
      <span className={styles.check} aria-hidden="true">
        {row.done && <CheckIcon size={14} weight="bold" />}
      </span>
      <span className={styles.name}>{row.name}</span>
      {row.amount && <span className={styles.amount}>{row.amount}</span>}
    </button>
    {row.typed.length > 0 && (
      <button
        type="button"
        className={styles.remove}
        aria-label={`Remove ${row.name}`}
        onClick={onRemove}
      >
        <XIcon size={16} />
      </button>
    )}
  </li>
);

/** What to buy for the week's plan, worked out as the plan changes. */
export const Groceries = () => {
  const queryClient = useQueryClient();
  const hydrated = useHydrated();
  const signedIn = useSession().status !== "unauthenticated";
  const now = useToday();
  const thisWeek = weekStartOf(now);
  const asked = useWeek();
  const week = asked < thisWeek ? thisWeek : asked;

  const plan = usePlanRange(week, addDays(week, 6), signedIn);
  const groceries = useGroceries(signedIn);

  // Days gone by were shopped for already.
  const planned = (plan.data ?? [])
    .filter(({ date }) => date >= now)
    .flatMap(({ items }) => items.filter(isRecipeItem));
  const recipeIds = [
    ...new Set(
      planned.filter(({ recipe }) => recipe).map(({ recipeId }) => recipeId),
    ),
  ];
  const recipes = useQueries({
    queries: recipeIds.map((id) => ({
      ...recipeQueryOptions(queryClient, id),
      // The cook's own recipes were just downloaded; no need to ask again.
      initialDataUpdatedAt: () =>
        queryClient.getQueryState(recipeTextsQueryOptions.queryKey)
          ?.dataUpdatedAt,
      staleTime: RECIPE_STALE_MS,
    })),
  });

  const textOf = (recipeId: string): string | undefined => {
    const recipe = recipes[recipeIds.indexOf(recipeId)]?.data;
    return recipe && (recipe.data ?? "");
  };
  const titlesOf = (items: typeof planned): string =>
    [
      ...new Set(
        items.flatMap(({ recipe }) =>
          recipe ? [recipe.title || "Untitled Recipe"] : [],
        ),
      ),
    ].join(", ");
  const loaded = planned.filter(
    ({ recipeId }) => textOf(recipeId) !== undefined,
  );
  const missing = planned.filter(
    ({ recipe, recipeId }) => recipe && textOf(recipeId) === undefined,
  );
  const bare = loaded.filter(
    ({ recipeId }) => recipePurchases(textOf(recipeId) ?? "").length === 0,
  );

  // A list that is still filling up would have items jumping about.
  const isLoading =
    !hydrated ||
    [plan, groceries, ...recipes].some(
      ({ isPending, fetchStatus, isError }) =>
        isPending && !isError && fetchStatus !== "paused",
    );
  const planFailed = !isLoading && !plan.data;
  const sections = isLoading
    ? []
    : groceryList(
        loaded.map(({ id, scale, recipeId }) => ({
          entry: id,
          scale,
          text: textOf(recipeId) ?? "",
        })),
        groceries.data ?? { ticks: [], extras: [] },
        fromIsoDate(now).setHours(0, 0, 0, 0),
      );
  const { change } = groceries;

  const retry = () => {
    for (const query of [plan, groceries, ...recipes]) {
      if (!query.data) {
        void query.refetch();
      }
    }
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <PageTitle>Groceries</PageTitle>
        <WeekNav week={week} futureOnly />
      </header>

      <AddItem
        onAdd={(items) =>
          change(
            ...items.map((text) => ({
              type: "add" as const,
              id: newItemId(),
              text,
            })),
          )
        }
      />

      {(planFailed || (!isLoading && missing.length > 0)) && (
        <div className={styles.note} role="status">
          <span>
            {planFailed
              ? "Couldn't load your plan."
              : `Couldn't load ${titlesOf(missing)}.`}
          </span>
          <button type="button" className={styles.retry} onClick={retry}>
            Retry
          </button>
        </div>
      )}
      {!isLoading && bare.length > 0 && (
        <p className={styles.note}>No ingredients in {titlesOf(bare)}.</p>
      )}

      <div className={styles.sections} aria-busy={isLoading}>
        {sections.map(({ aisle, rows }) => (
          <section key={aisle}>
            <h2 className={styles.aisle}>{aisle}</h2>
            <ul className={styles.rows}>
              {rows.map((row) => (
                <Row
                  key={row.key}
                  row={row}
                  onToggle={() =>
                    change({
                      type: row.done ? "untick" : "tick",
                      items: row.items,
                    })
                  }
                  onRemove={() =>
                    change(
                      ...row.typed.map((id) => ({
                        type: "remove" as const,
                        id,
                      })),
                    )
                  }
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {!isLoading && plan.data && planned.length === 0 && (
        <p className={styles.note}>
          <span>
            <Link
              className={styles.link}
              href={week === thisWeek ? "/plan" : `/plan?week=${week}`}
            >
              Plan a meal
            </Link>{" "}
            and its ingredients show up here.
          </span>
        </p>
      )}
    </div>
  );
};
