import { addDays, formatDay } from "../Plan/planDates";

/** "Today", "Tomorrow", then "Thursday". */
export const dayName = (date: string, now: string): string => {
  if (date === now) {
    return "Today";
  }
  return date === addDays(now, 1)
    ? "Tomorrow"
    : formatDay(date, { weekday: "long" });
};
