/** Where links that leave the app point. */
export const SITE_URL = "https://book-cook.vercel.app";

const MAX_NAME_LENGTH = 60;

/** "Crème Brûlée & Berries" as "creme-brulee-berries"; nothing in other scripts. */
const nameInLink = (title: string): string => {
  const words = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .match(/[a-z\d]+/g);
  return (words ?? []).reduce((name, word) => {
    const longer = name ? `${name}-${word}` : word;
    return longer.length > MAX_NAME_LENGTH ? name : longer;
  }, "");
};

/**
 * A shared recipe's own address, which Google and link previews can read. Only
 * the id finds it, so links with an old name, or none, keep working.
 */
export const publicRecipePath = (id: string, title = ""): string =>
  `/r/${[nameInLink(title), id].filter(Boolean).join("-")}`;
export const publicRecipeUrl = (id: string, title?: string): string =>
  `${SITE_URL}${publicRecipePath(id, title)}`;
