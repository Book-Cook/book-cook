/**
 * Calendar days as "YYYY-MM-DD" in the cook's own timezone. Plans are about
 * days on the cook's calendar, so nothing here goes through UTC.
 */

const pad = (value: number) => String(value).padStart(2, "0");

export const toIsoDate = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Local noon, so adding days never lands on a DST edge. */
export const fromIsoDate = (iso: string): Date => {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
};

export const isIsoDate = (value: unknown): value is string =>
  typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  toIsoDate(fromIsoDate(value)) === value;

export const addDays = (iso: string, days: number): string => {
  const date = fromIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
};

/** The Monday on or before the day. */
export const weekStartOf = (iso: string): string =>
  addDays(iso, -((fromIsoDate(iso).getDay() + 6) % 7));

export const weekOf = (start: string): string[] =>
  Array.from({ length: 7 }, (_, index) => addDays(start, index));

export const today = (): string => toIsoDate(new Date());

const formatters = new Map<string, Intl.DateTimeFormat>();

export const formatDay = (
  iso: string,
  options: Intl.DateTimeFormatOptions,
): string => {
  const key = JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(undefined, options);
    formatters.set(key, formatter);
  }
  return formatter.format(fromIsoDate(iso));
};

/** "Dec 14 – 20", or "Dec 28 – Jan 3" across a month. */
export const formatWeek = (
  start: string,
  end: string = addDays(start, 6),
): string => {
  if (start === end) {
    return formatDay(start, { month: "short", day: "numeric" });
  }
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `${formatDay(start, { month: "short", day: "numeric" })} – ${formatDay(
    end,
    sameMonth ? { day: "numeric" } : { month: "short", day: "numeric" },
  )}`;
};
