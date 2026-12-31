import type { NextApiResponse } from "next";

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
