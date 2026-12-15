export type ImportRecipePayload = {
  url: string;
  jsonLd?: string[];
  text?: string;
};

export type ImportFailureReason =
  | "blocked"
  | "unreachable"
  | "no-recipe"
  | "invalid-url"
  | "signed-out"
  | "error";

export class RecipeImportError extends Error {
  constructor(
    readonly reason: ImportFailureReason,
    message: string,
  ) {
    super(message);
    this.name = "RecipeImportError";
  }
}

/** Saves the recipe at a link, or finds the copy already saved from it. */
export const importRecipe = async (
  payload: ImportRecipePayload,
): Promise<{ recipeId: string; existing: boolean }> => {
  let response: Response;
  try {
    response = await fetch("/api/recipes/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new RecipeImportError("error", "You're offline. Try again when connected.");
  }
  const body = (await response.json().catch(() => ({}))) as {
    recipeId?: string;
    existing?: boolean;
    reason?: ImportFailureReason;
    message?: string;
  };
  if (response.ok && body.recipeId) {
    return { recipeId: body.recipeId, existing: Boolean(body.existing) };
  }
  if (response.status === 401) {
    throw new RecipeImportError("signed-out", "Sign in to import recipes.");
  }
  throw new RecipeImportError(
    body.reason ?? "error",
    body.message ?? "Import failed. Try again.",
  );
};
