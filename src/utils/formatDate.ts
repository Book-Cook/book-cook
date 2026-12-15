const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * "Dec 14, 2026", the en-US medium date, in local time. Built by hand because
 * the first Intl.DateTimeFormat on a page loads locale data: ~37ms of main
 * thread on a throttled phone, spent while the first recipe cards render.
 */
export const formatDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
};
