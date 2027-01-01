export type CookbookRecipe = { title: string; data: string };

/**
 * Reads a cookbook written in Markdown. Each "# Name" starts a recipe; what is
 * under it is the recipe, with its headings raised to where the editor puts
 * them ("## Steps" to "# Steps").
 */
export const splitCookbook = (text: string): CookbookRecipe[] => {
  const uses = new Map<string, number>();
  return text
    .replace(/\r\n?/g, "\n")
    .split(/^# /m)
    .slice(1)
    .flatMap((part) => {
      const [name, ...lines] = part.split("\n");
      const title = name.trim().slice(0, 500);
      const data = lines.join("\n").replace(/^##/gm, "#").trim();
      if (!title || !data) {
        return [];
      }
      // Recipes are told apart by title, and old books repeat theirs.
      const use = (uses.get(title) ?? 0) + 1;
      uses.set(title, use);
      return { title: use > 1 ? `${title} (${use})` : title, data };
    });
};
