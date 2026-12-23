import { useEffect, useState } from "react";
import {
  ArrowUUpLeftIcon,
  CaretLeftIcon,
  CaretRightIcon,
  DotsThreeIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { clsx } from "clsx";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import styles from "./Plan.module.css";
import { isRecipeItem, type PlanItem } from "./planApi";
import {
  addDays,
  formatDay,
  formatWeek,
  isIsoDate,
  today,
  weekOf,
  weekStartOf,
} from "./planDates";
import { PLAN_SLOT_ATTRIBUTE, PLAN_SNAPSHOT_KEY } from "./planEarlyPaint";
import { PlanThumb } from "./PlanThumb";
import { prefetchAround, usePlanRange } from "./usePlan";
import { formatScale } from "../ScaleControl/ScaleControl";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadSheets = () => import("./PlanSheets");

// The inline script builds the first meals with these.
const slotClasses = JSON.stringify({
  entries: styles.entries,
  entry: styles.entry,
  entryMain: styles.entryMain,
  entryTitle: styles.entryTitle,
  scaleBadge: styles.scaleBadge,
  iconButton: styles.iconButton,
  thumb: styles.thumb,
  thumbImage: styles.thumbImage,
});

type Open =
  | { sheet: "add"; date: string }
  | { sheet: "entry"; date: string; item: PlanItem }
  | null;

const Entry = ({
  item,
  onOptions,
}: {
  item: PlanItem;
  onOptions: () => void;
}) => {
  const recipe = isRecipeItem(item) ? item : null;
  const title = recipe
    ? (recipe.recipe?.title ?? "Recipe unavailable")
    : (item as { note: string }).note;
  const main = (
    <>
      {recipe && <PlanThumb recipe={recipe.recipe} />}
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
      <button
        type="button"
        className={styles.iconButton}
        aria-label={`Options for ${title}`}
        onClick={onOptions}
      >
        <DotsThreeIcon size={18} />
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
  const [openedHere] = useState(!hydrated);
  const slot = openedHere && !data && !isError && week === thisWeek;

  useEffect(() => {
    if (!data || week !== thisWeek) {
      return;
    }
    try {
      localStorage.setItem(
        PLAN_SNAPSHOT_KEY,
        JSON.stringify({ start: week, days: data }),
      );
    } catch {
      // Without storage the next open waits for the server.
    }
  }, [data, week, thisWeek]);

  useEffect(() => {
    // This week goes first; the others wait until it is on screen.
    if (signedIn && !isPending) {
      prefetchAround(queryClient, week);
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
            {hydrated &&
              (week === thisWeek ? (
                formatWeek(week)
              ) : (
                <button
                  type="button"
                  className={styles.weekReset}
                  title="Back to this week"
                  onClick={() => goTo(thisWeek)}
                >
                  <ArrowUUpLeftIcon size={14} aria-hidden="true" />
                  {formatWeek(week)}
                </button>
              ))}
          </span>
          <button
            type="button"
            className={styles.iconButton}
            aria-label="Next week"
            onClick={() => goTo(addDays(week, 7))}
          >
            <CaretRightIcon size={18} />
          </button>
        </div>
      </header>

      {isError && !data ? (
        <div className={styles.error}>
          <span>Couldn&apos;t load your plan.</span>
          <button
            type="button"
            className={styles.retry}
            onClick={() => void refetch()}
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {slot && (
            <div
              className={clsx(styles.days, styles.slot)}
              {...{ [PLAN_SLOT_ATTRIBUTE]: slotClasses }}
              suppressHydrationWarning
              // Always empty; it tells React to leave the contents alone.
              // eslint-disable-next-line react/no-danger
              dangerouslySetInnerHTML={{ __html: "" }}
            />
          )}
          <div className={styles.days} aria-busy={isPending}>
            {days.map((date, index) => {
              const items = data?.find((day) => day.date === date)?.items ?? [];
              const isToday = hydrated && date === now;
              return (
                <section
                  key={index}
                  className={styles.day}
                  data-today={isToday || undefined}
                  data-empty={data && items.length === 0 ? true : undefined}
                  data-past={(hydrated && date < now) || undefined}
                  aria-current={isToday ? "date" : undefined}
                  aria-label={
                    hydrated
                      ? `${isToday ? "Today, " : ""}${formatDay(date, {
                          weekday: "long",
                          month: "long",
                          day: "numeric",
                        })}`
                      : undefined
                  }
                >
                  <h2 className={styles.dayName}>
                    {formatDay(date, { weekday: "short" })}
                    <span className={styles.dayDate}>
                      {hydrated && formatDay(date, { day: "numeric" })}
                    </span>
                  </h2>
                  {items.length > 0 ? (
                    <ul className={styles.entries}>
                      {items.map((item) => (
                        <Entry
                          key={item.id}
                          item={item}
                          onOptions={() => show({ sheet: "entry", date, item })}
                        />
                      ))}
                    </ul>
                  ) : (
                    <button
                      type="button"
                      className={styles.addButton}
                      aria-label={`Add to ${formatDay(date, { weekday: "long" })}`}
                      disabled={isPending}
                      onClick={() => show({ sheet: "add", date })}
                    >
                      <PlusIcon size={16} />
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}

      {sheets && open?.sheet === "add" && (
        <sheets.AddToDaySheet date={open.date} onClose={() => setOpen(null)} />
      )}
      {sheets && open?.sheet === "entry" && (
        <sheets.EntrySheet
          item={open.item}
          date={open.date}
          anchor={week}
          onAdd={() => show({ sheet: "add", date: open.date })}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
};
