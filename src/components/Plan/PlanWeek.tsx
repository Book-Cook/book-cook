import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowUUpLeftIcon,
  CaretLeftIcon,
  CaretRightIcon,
  DotsThreeIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";
import { flushSync } from "react-dom";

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
import { PLAN_SNAPSHOT_KEY } from "./planSnapshot";
import { PlanThumb } from "./PlanThumb";
import { prefetchAround, usePlanChange, usePlanRange } from "./usePlan";
import { usePlanReorder } from "./usePlanReorder";
import { EarlySlot } from "../EarlySlot";
import { formatScale } from "../ScaleControl/ScaleControl";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadSheets = () => import("./PlanSheets");
const loadMenu = () => import("./PlanEntryMenu").then((m) => m.PlanEntryMenu);

// The inline script builds the first meals with these.
const slotClasses = {
  entries: styles.entries,
  entry: styles.entry,
  entryMain: styles.entryMain,
  entryTitle: styles.entryTitle,
  scaleBadge: styles.scaleBadge,
  iconButton: styles.iconButton,
  thumb: styles.thumb,
  thumbImage: styles.thumbImage,
};

type Open =
  | { view: "add"; date: string }
  | { view: "menu"; date: string; id: string; anchor: HTMLElement }
  | { view: "move"; date: string; id: string }
  | null;

const titleOf = (item: PlanItem): string => {
  if (!isRecipeItem(item)) {
    return item.note;
  }
  return item.recipe
    ? item.recipe.title || "Untitled Recipe"
    : "Recipe unavailable";
};

/** A note typed in its own row. Enter or leaving saves; Escape doesn't. */
const NoteInput = ({
  note,
  onDone,
}: {
  note: string;
  onDone: (note: string | null, byKey: boolean) => void;
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  const doneRef = useRef(false);
  const finish = (next: string | null, byKey: boolean) => {
    // Removing the focused field can also blur it.
    if (!doneRef.current) {
      doneRef.current = true;
      onDone(next, byKey);
    }
  };
  useLayoutEffect(() => {
    const field = ref.current;
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }, []);
  return (
    <textarea
      ref={ref}
      className={styles.noteInput}
      aria-label="Note"
      rows={1}
      maxLength={120}
      defaultValue={note}
      enterKeyHint="done"
      data-no-drag
      onBlur={(event) => finish(event.currentTarget.value.trim(), false)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing) {
          return;
        }
        if (event.key === "Enter") {
          event.preventDefault();
          finish(event.currentTarget.value.trim(), true);
        } else if (event.key === "Escape") {
          finish(null, true);
        }
      }}
    />
  );
};

const Entry = ({
  item,
  expanded,
  onOptions,
  onNote,
}: {
  item: PlanItem;
  expanded: boolean;
  onOptions: (button: HTMLElement) => void;
  onNote: (note: string) => void;
}) => {
  const mainRef = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const optionsRef = useRef<HTMLButtonElement>(null);
  const recipe = isRecipeItem(item) ? item : null;
  const title = titleOf(item);
  const main = (
    <>
      {recipe && <PlanThumb recipe={recipe.recipe} />}
      <span className={styles.entryTitle} data-muted={!recipe || undefined}>
        {title}
      </span>
      {recipe && recipe.scale !== 1 && (
        <span className={styles.scaleBadge}>{formatScale(recipe.scale)}</span>
      )}
    </>
  );
  return (
    <li className={styles.entry} data-id={item.id}>
      {recipe?.recipe ? (
        <Link
          href={`/recipes/${recipe.recipeId}`}
          className={styles.entryMain}
          draggable={false}
        >
          {main}
        </Link>
      ) : editing && !recipe ? (
        <NoteInput
          note={title}
          onDone={(note, byKey) => {
            if (note && note !== title) {
              onNote(note);
            }
            if (byKey) {
              flushSync(() => setEditing(false));
              mainRef.current?.focus();
            } else {
              setEditing(false);
            }
          }}
        />
      ) : (
        <button
          ref={mainRef}
          type="button"
          className={styles.entryMain}
          aria-label={recipe ? undefined : `Edit ${title}`}
          onClick={() =>
            recipe
              ? optionsRef.current && onOptions(optionsRef.current)
              : setEditing(true)
          }
        >
          {main}
        </button>
      )}
      <button
        ref={optionsRef}
        type="button"
        className={styles.iconButton}
        aria-label={`Options for ${title}`}
        aria-haspopup="menu"
        aria-expanded={expanded}
        aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
        data-no-drag
        onClick={(event) => onOptions(event.currentTarget)}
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
  const [EntryMenu, requestMenu] = useIdleImport(loadMenu);
  const show = (next: Open): void => {
    if (next?.view === "menu") {
      requestMenu();
    } else {
      requestSheets();
    }
    setOpen(next);
  };
  const close = () => setOpen(null);
  const change = usePlanChange();
  const reorder = usePlanReorder(days, data);
  // Looked up afresh, so a size picked in the menu shows there too.
  const opened =
    open && open.view !== "add"
      ? data
          ?.find(({ date }) => date === open.date)
          ?.items.find(({ id }) => id === open.id)
      : undefined;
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
          {slot && <EarlySlot className={styles.days} classes={slotClasses} />}
          <div
            ref={reorder.ref}
            className={styles.days}
            aria-busy={isPending}
            // Moves the focused entry; the entries hold the controls.
            onKeyDown={reorder.onKeyDown}
          >
            {days.map((date, index) => {
              const items = data?.find((day) => day.date === date)?.items ?? [];
              const isToday = hydrated && date === now;
              return (
                <section
                  key={index}
                  className={styles.day}
                  data-date={date}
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
                  {items.length > 0 && (
                    <ul className={styles.entries}>
                      {items.map((item) => (
                        <Entry
                          key={item.id}
                          item={item}
                          expanded={
                            open?.view === "menu" && open.id === item.id
                          }
                          onOptions={(anchor) =>
                            show({ view: "menu", date, id: item.id, anchor })
                          }
                          onNote={(note) =>
                            change({ type: "update", date, id: item.id, note })
                          }
                        />
                      ))}
                    </ul>
                  )}
                  <button
                    type="button"
                    className={styles.addButton}
                    aria-label={`Add to ${formatDay(date, { weekday: "long" })}`}
                    disabled={isPending}
                    onClick={() => show({ view: "add", date })}
                  >
                    <PlusIcon size={18} />
                  </button>
                </section>
              );
            })}
          </div>
        </>
      )}

      <div className={styles.announcement} role="status">
        {reorder.announcement}
      </div>

      {EntryMenu && open?.view === "menu" && opened && (
        <EntryMenu
          open
          anchor={open.anchor}
          date={open.date}
          item={opened}
          onMove={() => show({ ...open, view: "move" })}
          onClose={() => setOpen((now) => (now?.view === "menu" ? null : now))}
        />
      )}
      {sheets && open?.view === "add" && (
        <sheets.AddToDaySheet date={open.date} onClose={close} />
      )}
      {sheets && open?.view === "move" && opened && (
        <sheets.MoveSheet
          title={titleOf(opened)}
          date={open.date}
          anchor={week}
          onMove={(to) => reorder.move(open.id, open.date, to)}
          onClose={close}
        />
      )}
    </div>
  );
};
