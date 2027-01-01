import { HOURLY_LIMITS } from "./hourlyLimits";
import { getDb } from "../utils/db";

const WINDOW_MS = 60 * 60 * 1000;

/**
 * Counts one attempt and says whether it is over the hourly limit. Attempts are
 * stored in MongoDB, as serverless instances share no memory; an index made
 * with the rest in clients/mongo.ts deletes them after the hour.
 */
export const isRateLimited = async (
  action: keyof typeof HOURLY_LIMITS,
  userId: string,
): Promise<boolean> => {
  const attempts = (await getDb()).collection(`${action}_attempts`);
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
