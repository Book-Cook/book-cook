import * as React from "react";
import {
  CalendarCheckIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import { clsx } from "clsx";

import styles from "./CalendarToolbar.module.css";
import type { CalendarView } from "../MealPlanCalendar/MealPlanCalendar.types";

import { Button } from "../../Button";
import { Text } from "../../Text";

interface CalendarToolbarProps {
  view: CalendarView;
  currentDate: Date;
  onViewChange: (view: CalendarView) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
}

export const CalendarToolbar: React.FC<CalendarToolbarProps> = React.memo(
  function CalendarToolbar({
    view,
    currentDate,
    onViewChange,
    onPrevious,
    onNext,
    onToday,
  }) {
    const formatDateDisplay = () => {
      const options: Intl.DateTimeFormatOptions = {
        year: "numeric",
        month: "long",
      };

      if (view === "day") {
        options.day = "numeric";
        options.weekday = "long";
      } else if (view === "week") {
        const start = new Date(currentDate);
        const day = start.getDay();
        start.setDate(start.getDate() - day);
        const end = new Date(start);
        end.setDate(end.getDate() + 6);

        return `${start.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        })} - ${end.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}`;
      }

      return currentDate.toLocaleDateString("en-US", options);
    };

    return (
      <div className={styles.viewControls}>
        <div className={styles.viewButtons}>
          <Button
            appearance="subtle"
            size="sm"
            className={clsx(
              styles.viewButton,
              view === "day" && styles.viewButtonActive,
            )}
            onClick={() => onViewChange("day")}
          >
            Day
          </Button>
          <Button
            appearance="subtle"
            size="sm"
            className={clsx(
              styles.viewButton,
              view === "week" && styles.viewButtonActive,
            )}
            onClick={() => onViewChange("week")}
          >
            Week
          </Button>
          <Button
            appearance="subtle"
            size="sm"
            className={clsx(
              styles.viewButton,
              view === "month" && styles.viewButtonActive,
            )}
            onClick={() => onViewChange("month")}
          >
            Month
          </Button>
        </div>

        <Text className={styles.dateDisplay}>{formatDateDisplay()}</Text>

        <div className={styles.navigationButtons}>
          <Button
            appearance="subtle"
            size="sm"
            shape="square"
            startIcon={<CaretLeftIcon size={16} />}
            onClick={onPrevious}
            title="Previous"
          />
          <Button
            appearance="subtle"
            size="sm"
            startIcon={<CalendarCheckIcon size={16} />}
            onClick={onToday}
          >
            Today
          </Button>
          <Button
            appearance="subtle"
            size="sm"
            shape="square"
            startIcon={<CaretRightIcon size={16} />}
            onClick={onNext}
            title="Next"
          />
        </div>
      </div>
    );
  },
);
