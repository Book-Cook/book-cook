import type { NextApiResponse } from "next";

import { inBatches } from "../utils/inBatches";
import { publicRecipePath } from "../utils/publicSite";

/**
 * Rebuilds a recipe's public page now, so an edit shows and a recipe that is
 * no longer shared is gone.
 */
export const refreshPublicPage = async (
  res: NextApiResponse,
  id: string,
): Promise<void> => {
  try {
    await res.revalidate(publicRecipePath(id));
  } catch (error) {
    console.error("Failed to refresh a public recipe page:", error);
  }
};

const REFRESHED_AT_ONCE = 20;

export const refreshPublicPages = (
  res: NextApiResponse,
  ids: string[],
): Promise<void> =>
  inBatches(ids, REFRESHED_AT_ONCE, (batch) =>
    Promise.all(batch.map((id) => refreshPublicPage(res, id))),
  );
