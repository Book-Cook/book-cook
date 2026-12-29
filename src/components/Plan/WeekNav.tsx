import {
  ArrowUUpLeftIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/router";

import styles from "./Plan.module.css";
import {
  addDays,
  formatWeek,
  isIsoDate,
  today,
  weekStartOf,
} from "./planDates";

import { useHydrated } from "../../hooks/useHydrated";

/** The Monday of the week in the address, or of this week. */
export const useWeek = (): string => {
  const { week } = useRouter().query;
  return weekStartOf(isIsoDate(week) ? week : today());
};

type WeekNavProps = {
  week: string;
  /** Stops at this week, where the past is of no use. */
  futureOnly?: boolean;
};

export const WeekNav = ({ week, futureOnly = false }: WeekNavProps) => {
  const router = useRouter();
  const thisWeek = weekStartOf(today());
  // The page's HTML is made at build time, so its dates belong to that week.
  const hydrated = useHydrated();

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
    <div className={styles.weekNav}>
      <button
        type="button"
        className={styles.iconButton}
        aria-label="Previous week"
        disabled={futureOnly && hydrated && week <= thisWeek}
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
  );
};
