/** Where links that leave the app point. */
export const SITE_URL = "https://book-cook.vercel.app";

/** A shared recipe's own address, which Google and link previews can read. */
export const publicRecipePath = (id: string): string => `/r/${id}`;
export const publicRecipeUrl = (id: string): string =>
  `${SITE_URL}${publicRecipePath(id)}`;
