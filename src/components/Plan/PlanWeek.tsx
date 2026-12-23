import { useEffect, useState } from "react";
import {
  CaretLeftIcon,
  CaretRightIcon,
  DotsThreeIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import styles from "./Plan.module.css";
import { isRecipeItem, planQueryOptions, type PlanItem } from "./planApi";
import {
  addDays,
  formatDay,
  formatWeek,
  isIsoDate,
  today,
  weekOf,
  weekStartOf,
} from "./planDates";
import { PlanThumb } from "./PlanThumb";
import { usePlanRange } from "./usePlan";
import { formatScale } from "../ScaleControl/ScaleControl";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadSheets = () => import("./PlanSheets");

// Two either side, so quick taps through the weeks stay ahead of the network.
const NEARBY_WEEKS = [7, -7, 14, -14];

type Open =
  | { sheet: "add"; date: string }
  | { sheet: "entry"; date: string; item: PlanItem }
  | null;

const Entry = ({
  item,
  isToday,
  onOptions,
}: {
  item: PlanItem;
  isToday: boolean;
  onOptions: () => void;
}) => {
  const recipe = isRecipeItem(item) ? item : null;
  const title = recipe
    ? (recipe.recipe?.title ?? "Recipe unavailable")
    : (item as { note: string }).note;
  const main = (
    <>
      <PlanThumb recipe={recipe?.recipe} note={!recipe} />
      <span className={styles.entryTitle} data-muted={!recipe || undefined}>
        {title || "Untitled Recipe"}
      </span>
      {recipe && recipe.scale !== 1 && (
        <span className={styles.scaleBadge}>{formatScale(recipe.scale)}</span>
      )}
    </>
  );
  return (
    <li className={styles.entry}>
      {recipe?.recipe ? (
        <Link href={`/recipes/${recipe.recipeId}`} className={styles.entryMain}>
          {main}
        </Link>
      ) : (
        <button type="button" className={styles.entryMain} onClick={onOptions}>
          {main}
        </button>
      )}
      {isToday && recipe?.recipe && (
        <Link
          href={`/recipes/${recipe.recipeId}?cook=${recipe.scale}`}
          className={styles.cookLink}
          aria-label={`Cook ${title}`}
        >
          Cook
        </Link>
      )}
      <button
        type="button"
        className={styles.iconButton}
        aria-label={`Options for ${title}`}
        onClick={onOptions}
      >
        <DotsThreeIcon size={20} weight="bold" />
      </button>
    </li>
  );
};

/** A week of meals, Monday first, one list per day. */
export const PlanWeek = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const now = today();
  const thisWeek = weekStartOf(now);
  const week = isIsoDate(router.query.week)
    ? weekStartOf(router.query.week)
    : thisWeek;
  const days = weekOf(week);
  const end = days[6];
  // Starts alongside the session check; waiting for it doubled the delay.
  const signedIn = useSession().status !== "unauthenticated";
  const { data, isPending, isError, refetch } = usePlanRange(
    week,
    end,
    signedIn,
  );
  const [open, setOpen] = useState<Open>(null);
  const [sheets, requestSheets] = useIdleImport(loadSheets);
  const show = (next: Open): void => {
    requestSheets();
    setOpen(next);
  };
  // The page's HTML is made at build time, so its dates belong to that week.
  const hydrated = useHydrated();

  useEffect(() => {
    // This week goes first; the others wait until it is on screen.
    if (!signedIn || isPending) {
      return;
    }
    for (const offset of NEARBY_WEEKS) {
      const start = addDays(week, offset);
      void queryClient.prefetchQuery(
        planQueryOptions(start, addDays(start, 6)),
      );
    }
  }, [queryClient, signedIn, isPending, week]);

  const goTo = (start: string) =>
    void router.replace(
      {
        pathname: router.pathname,
        query: start === thisWeek ? {} : { week: start },
      },
      undefined,
      { shallow: true, scroll: false },
    );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <PageTitle>Plan</PageTitle>
        <div className={styles.weekNav}>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Previous week"
            onClick={() => goTo(addDays(week, -7))}
          >
            <CaretLeftIcon size={18} />
          </button>
          <span className={styles.weekLabel} aria-live="polite">
            {hydrated && formatWeek(week)}
          </span>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Next week"
            onClick={() => goTo(addDays(week, 7))}
          >
            <CaretRightIcon size={18} />
          </button>
          {week !== thisWeek && (
            <button
              type="button"
              className={styles.todayButton}
              onClick={() => goTo(thisWeek)}
            >
              Today
            </button>
          )}
        </div>
      </header>

      {isError && !data ? (
        <div className={styles.error}>
          <span>Couldn&apos;t load your plan.</span>
          <button
            type="button"
            className={styles.todayButton}
            onClick={() => void refetch()}
          >
            Retry
          </button>
        </div>
      ) : (
        <div className={styles.days} aria-busy={isPending}>
          {days.map((date, index) => {
            const items = data?.find((day) => day.date === date)?.items ?? [];
            const isToday = hydrated && date === now;
            return (
              <section
                key={index}
                className={styles.day}
                data-today={isToday || undefined}
                data-empty={items.length === 0 || undefined}
                data-past={(hydrated && date < now) || undefined}
                aria-label={
                  hydrated
                    ? formatDay(date, {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                      })
                    : undefined
                }
              >
                <div className={styles.dayHeader}>
                  <h2 className={styles.dayName}>
                    {formatDay(date, { weekday: "long" })}
                    <span className={styles.dayDate}>
                      {hydrated &&
                        (isToday
                          ? "Today"
                          : formatDay(date, { day: "numeric" }))}
                    </span>
                  </h2>
                  <button
                    type="button"
                    className={styles.addButton}
                    aria-label={`Add to ${formatDay(date, { weekday: "long" })}`}
                    disabled={isPending}
                    onClick={() => show({ sheet: "add", date })}
                  >
                    <PlusIcon size={16} />
                  </button>
                </div>
                {items.length > 0 && (
                  <ul className={styles.entries}>
                    {items.map((item) => (
                      <Entry
                        key={item.id}
                        item={item}
                        isToday={isToday}
                        onOptions={() => show({ sheet: "entry", date, item })}
                      />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {sheets && open?.sheet === "add" && (
        <sheets.AddToDaySheet date={open.date} onClose={() => setOpen(null)} />
      )}
      {sheets && open?.sheet === "entry" && (
        <sheets.EntrySheet
          item={open.item}
          date={open.date}
          anchor={week}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
};
