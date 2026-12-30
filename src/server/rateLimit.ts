import { getDb } from "../utils/db";

const WINDOW_MS = 60 * 60 * 1000;

/** What one person may do in an hour before it stops looking like cooking. */
const HOURLY_LIMITS = {
  upload: 20,
  import: 60,
  alert: 200,
  add: 100,
  rate: 100,
  follow: 100,
  report: 20,
} as const;

/**
 * Counts one attempt and says whether it is over the hourly limit. Attempts are
 * stored in MongoDB, as serverless instances share no memory; a TTL index
 * deletes them after the hour.
 */
export const isRateLimited = async (
  action: keyof typeof HOURLY_LIMITS,
  userId: string,
): Promise<boolean> => {
  const attempts = (await getDb()).collection(`${action}_attempts`);
  // Does nothing once the index exists.
  await attempts.createIndex(
    { createdAt: 1 },
    { expireAfterSeconds: WINDOW_MS / 1000 },
  );
  const recent = await attempts.countDocuments({
    userId,
    createdAt: { $gt: new Date(Date.now() - WINDOW_MS) },
  });
  if (recent >= HOURLY_LIMITS[action]) {
    return true;
  }
  await attempts.insertOne({ userId, createdAt: new Date() });
  return false;
};
