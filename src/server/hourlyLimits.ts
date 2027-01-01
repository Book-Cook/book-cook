/** What one person may do in an hour before it stops looking like cooking. */
export const HOURLY_LIMITS = {
  create: 300,
  upload: 20,
  import: 60,
  alert: 200,
  add: 100,
  rate: 100,
  follow: 100,
  report: 20,
} as const;
