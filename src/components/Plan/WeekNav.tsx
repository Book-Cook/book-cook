import {
  ArrowUUpLeftIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/router";

import styles from "./Plan.module.css";
import { addDays, formatWeek, isIsoDate, weekStartOf } from "./planDates";
import { useToday } from "./useToday";

import { useHydrated } from "../../hooks/useHydrated";

/** The Monday of the week in the address, or of this week. */
export const useWeek = (): string => {
  const { week } = useRouter().query;
  const now = useToday();
  return weekStartOf(isIsoDate(week) ? week : now);
};

type WeekNavProps = {
  /** The first of the seven days shown. */
  week: string;
  /** Where the page opens, and what tapping the dates goes back to. */
  home: string;
  /** Nothing before `home` is of use. */
  futureOnly?: boolean;
};

export const WeekNav = ({ week, home, futureOnly = false }: WeekNavProps) => {
  const router = useRouter();
  const previous = addDays(week, -7);
  // The page's HTML is made at build time, so its dates belong to that week.
  const hydrated = useHydrated();

  const goTo = (start: string) =>
    void router.replace(
      {
        pathname: router.pathname,
        query: start === home ? {} : { week: start },
      },
      undefined,
      { shallow: true, scroll: false },
    );

  return (
    <div className={styles.weekNav}>
      <button
        type="button"
        className={styles.iconButton}
        aria-label="Previous week"
        disabled={futureOnly && hydrated && week <= home}
        onClick={() => goTo(futureOnly && previous < home ? home : previous)}
      >
        <CaretLeftIcon size={18} />
      </button>
      <span className={styles.weekLabel} aria-live="polite">
        {hydrated &&
          (week === home ? (
            formatWeek(week)
          ) : (
            <button
              type="button"
              className={styles.weekReset}
              title="Back to this week"
              onClick={() => goTo(home)}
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
  );
};
