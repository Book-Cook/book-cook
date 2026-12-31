import type { ErrorEvent } from "@sentry/nextjs";

/**
 * Everything that could hold a cook's own words or say who they are stays out
 * of reports: addresses, cookies, requests, searches and database values.
 */
export const DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  databaseQueryData: false,
};

/** One in ten visits is timed in production. */
export const TRACES_SAMPLE_RATE =
  process.env.NODE_ENV === "development" ? 1 : 0.1;

/** Databases and parsers quote the data they choked on; code rarely does. */
const withoutData = (text: string) =>
  text
    .replace(/"[^"]*"/g, '"…"')
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g, "[email]");

/** Leaves what broke and where, and takes out whose data it was. */
export const withoutPrivateData = (event: ErrorEvent): ErrorEvent => ({
  ...event,
  message: event.message && withoutData(event.message),
  exception: event.exception && {
    ...event.exception,
    values: event.exception.values?.map((value) => ({
      ...value,
      value: value.value && withoutData(value.value),
    })),
  },
  // Logs repeat the error above, with its details still in.
  logentry: undefined,
  extra: undefined,
  breadcrumbs: event.breadcrumbs?.filter(
    ({ category }) => category !== "console",
  ),
  // Left out, Sentry works out a city from the connection.
  user: { geo: {} },
});
