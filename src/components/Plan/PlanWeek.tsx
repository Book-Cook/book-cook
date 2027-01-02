import { useEffect, useState } from "react";
import { BasketIcon } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSession } from "next-auth/react";

import styles from "./Plan.module.css";
import { weekOf, weekStartOf } from "./planDates";
import { PlanDays } from "./PlanDays";
import { PLAN_SNAPSHOT_KEY } from "./planSnapshot";
import { prefetchAround, usePlanRange } from "./usePlan";
import { useToday } from "./useToday";
import { useWeek, WeekNav } from "./WeekNav";
import { EarlySlot } from "../EarlySlot";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";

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

/** A week of meals, Monday first, one list per day. */
export const PlanWeek = () => {
  const queryClient = useQueryClient();
  const now = useToday();
  const thisWeek = weekStartOf(now);
  const week = useWeek();
  const days = weekOf(week);
  const end = days[6];
  // Starts alongside the session check; waiting for it doubled the delay.
  const signedIn = useSession().status !== "unauthenticated";
  const { data, isPending, isError, refetch } = usePlanRange(
    week,
    end,
    signedIn,
  );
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

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <PageTitle>Plan</PageTitle>
        <div className={styles.headerActions}>
          <Link
            className={styles.iconButton}
            href={week > thisWeek ? `/groceries?week=${week}` : "/groceries"}
            aria-label="Groceries"
            title="Groceries"
          >
            <BasketIcon size={18} />
          </Link>
          <WeekNav week={week} home={thisWeek} />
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
          <PlanDays days={days} data={data} isPending={isPending} />
        </>
      )}
    </div>
  );
};
