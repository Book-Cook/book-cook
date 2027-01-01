import { fetchJson } from "src/utils";
import { inBatches } from "src/utils/inBatches";
import type { CookbookRecipe } from "src/utils/splitCookbook";

const BATCH = 50;

/**
 * Publishes a cookbook a few recipes at a time and returns its id. Sending one
 * again only updates it, so a failed upload can be started over.
 */
export const addCookbook = async (
  name: string,
  recipes: CookbookRecipe[],
  onProgress: (sent: number) => void,
): Promise<string> => {
  let cookbook = "";
  await inBatches(recipes, BATCH, async (batch, start) => {
    onProgress(start);
    const { id } = await fetchJson<{ id: string }>("/api/community/cookbooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, recipes: batch }),
    });
    cookbook = id;
  });
  return cookbook;
};
