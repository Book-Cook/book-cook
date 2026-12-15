import type { CreateRecipeResponse, RecipeContent } from "../types";

type SendOptions = {
  /** Lets the request finish after the page closes; browsers cap such bodies at 64 KB. */
  keepalive?: boolean;
};

const KEEPALIVE_MAX_BYTES = 60_000;

const send = async (
  url: string,
  method: "POST" | "PUT",
  body: object,
  { keepalive = false }: SendOptions,
) => {
  const json = JSON.stringify(body);
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: json,
    keepalive: keepalive && json.length < KEEPALIVE_MAX_BYTES,
  });
  if (!response.ok) {
    throw new Error(`Failed to save recipe (${response.status})`);
  }
  return response;
};

/** Creates a private recipe and resolves to its id. */
export const createRecipe = async (
  content: RecipeContent,
  options: SendOptions = {},
): Promise<string> => {
  const response = await send(
    "/api/recipes",
    "POST",
    { ...content, imageURL: "", isPublic: false },
    options,
  );
  return ((await response.json()) as CreateRecipeResponse).recipeId;
};

export const updateRecipe = async (
  recipeId: string,
  content: RecipeContent,
  options: SendOptions = {},
): Promise<void> => {
  await send(`/api/recipes/${recipeId}`, "PUT", content, options);
};
