import { fetchRecipePage } from "./fetchRecipePage";
import type { ImportedRecipe } from "./parseRecipe";
import { extractJsonLdBlocks, parseRecipeJsonLd } from "./parseRecipe";

export type ImportSource = { url: string };

export type ImportFailure = "blocked" | "unreachable" | "no-recipe";

export type ImportResult =
  | { ok: true; recipe: ImportedRecipe }
  | { ok: false; reason: ImportFailure };

const TRACKING_PARAMS =
  /^(utm_\w+|fbclid|gclid|mc_cid|mc_eid|ref|_ga|__cf_chl_\w+)$/i;

/** The same page always maps to one source, so re-importing finds the copy. */
export const normaliseSourceUrl = (raw: string): string | null => {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_PARAMS.test(key)) {
        url.searchParams.delete(key);
      }
    }
    return url.href;
  } catch {
    return null;
  }
};

const toResult = (recipe: ImportedRecipe | null): ImportResult =>
  recipe ? { ok: true, recipe } : { ok: false, reason: "no-recipe" };

export const readRecipe = async (
  source: ImportSource,
): Promise<ImportResult> => {
  const page = await fetchRecipePage(source.url);
  if (!page.ok) {
    return page;
  }
  return toResult(parseRecipeJsonLd(extractJsonLdBlocks(page.html), page.url));
};
