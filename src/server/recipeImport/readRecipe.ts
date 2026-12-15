import { extractRecipeWithAi, htmlToText, isAiConfigured } from "./extractRecipeWithAi";
import { fetchRecipePage } from "./fetchRecipePage";
import type { ImportedRecipe } from "./parseRecipe";
import { extractJsonLdBlocks, parseRecipeJsonLd } from "./parseRecipe";

export type ImportSource = {
  url: string;
  /**
   * Sent by the bookmarklet, which reads the page in the user's own browser,
   * so sites that block servers still import.
   */
  jsonLd?: string[];
  text?: string;
};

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

const withAiFallback = async (
  recipe: ImportedRecipe | null,
  text: string,
): Promise<ImportResult> => {
  if (recipe) {
    return { ok: true, recipe };
  }
  if (text.trim().length > 0 && isAiConfigured()) {
    try {
      const extracted = await extractRecipeWithAi(text);
      if (extracted) {
        return { ok: true, recipe: extracted };
      }
    } catch (error) {
      console.error("[recipe import] AI extraction failed", error);
    }
  }
  return { ok: false, reason: "no-recipe" };
};

export const readRecipe = async (source: ImportSource): Promise<ImportResult> => {
  if (source.jsonLd || source.text) {
    return withAiFallback(
      parseRecipeJsonLd(source.jsonLd ?? [], source.url),
      source.text ?? "",
    );
  }
  const page = await fetchRecipePage(source.url);
  if (!page.ok) {
    return page;
  }
  return withAiFallback(
    parseRecipeJsonLd(extractJsonLdBlocks(page.html), page.url),
    htmlToText(page.html),
  );
};
