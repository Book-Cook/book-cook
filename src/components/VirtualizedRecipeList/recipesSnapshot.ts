import type { Collection } from "src/utils/collections";

import type { Recipe } from "../../clientToServer/types";

/**
 * localStorage key for the first page as last seen:
 * `{ pageSize, recipes, collections }`.
 */
export const RECIPES_SNAPSHOT_KEY = "book-cook-recipes-page";

/** Keeps what the cards show, so the next open can draw them at once. */
export const saveRecipesSnapshot = (
  pageSize: number,
  recipes: Recipe[],
  collections?: Collection[],
): void => {
  try {
    localStorage.setItem(
      RECIPES_SNAPSHOT_KEY,
      JSON.stringify({
        pageSize,
        collections,
        recipes: recipes.map(
          ({ _id, title, emoji, imageURL, createdAt, tags }) => ({
            _id,
            title,
            emoji,
            imageURL,
            createdAt,
            tags,
          }),
        ),
      }),
    );
  } catch {
    // Without storage the next open waits for the server.
  }
};
