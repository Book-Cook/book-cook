type Content = { title?: unknown; data?: unknown; tags?: unknown };

const hasText = (value: unknown): boolean =>
  typeof value === "string" && value.trim() !== "";

/** Markdown that only holds empty blocks, such as "# ", "- " or a lone "/". */
const EMPTY_BLOCKS = /^\s*\d+\.\s*$|&nbsp;|[\s#>*_\-/|\\[\]]/gm;

/** Whether a recipe has no title, text or tags. An emoji alone doesn't count. */
export const isBlankRecipe = ({ title, data, tags }: Content): boolean =>
  !hasText(title) &&
  !(typeof data === "string" && hasText(data.replace(EMPTY_BLOCKS, ""))) &&
  !(Array.isArray(tags) && tags.some(hasText));
