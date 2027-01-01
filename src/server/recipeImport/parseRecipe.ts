/**
 * Reads the schema.org Recipe that recipe sites publish as JSON-LD (Google
 * requires it for recipe search results, so almost every recipe page has
 * one) and turns it into a Book Cook recipe.
 */

export type ImportedRecipe = {
  title: string;
  description?: string;
  imageURL?: string;
  ingredients: string[];
  /** Unnamed when the recipe has one plain list of steps. */
  sections: { name?: string; steps: string[] }[];
  yield?: string;
  totalTime?: string;
  tags: string[];
};

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  deg: "°",
  frac12: "½",
  frac13: "⅓",
  frac14: "¼",
  frac34: "¾",
  times: "×",
};

const decodeEntities = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|[a-z\d]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const point =
        code[1].toLowerCase() === "x"
          ? parseInt(code.slice(2), 16)
          : parseInt(code.slice(1), 10);
      return point <= 0x10ffff ? String.fromCodePoint(point) : match;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? match;
  });

/** In one pass, tags within tags included: "<scr<b>ipt>" leaves nothing. */
const stripTags = (html: string): string => {
  const kept: string[] = [];
  const opened: number[] = [];
  for (const piece of html.replace(/<br\s*\/?>/gi, " ").split(/([<>])/)) {
    if (piece === "<") {
      opened.push(kept.length);
    } else if (piece === ">") {
      kept.length = opened.pop() ?? kept.length;
    } else {
      kept.push(piece);
    }
  }
  return kept.join("");
};

/** Sites put HTML and entities inside JSON-LD strings; keep only the text. */
export const cleanText = (value: unknown): string =>
  typeof value === "string" || typeof value === "number"
    ? stripTags(decodeEntities(stripTags(String(value))))
        .replace(/\s+/g, " ")
        .trim()
    : "";

/**
 * WP Recipe Maker, used by many food blogs, wraps notes in parentheses it
 * already adds: "fillets (, thinly sliced)" and "oil ((or other oil))".
 */
const cleanIngredient = (value: unknown) =>
  cleanText(value)
    .replace(/\s*\(,\s*((?:[^()]|\([^()]*\))*)\)/g, ", $1")
    .replace(/\(\(([^()]*)\)\)/g, "($1)");

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asArray = <T>(value: T | T[] | undefined | null): T[] =>
  value === undefined || value === null
    ? []
    : Array.isArray(value)
      ? value
      : [value];

const hasType = (node: JsonObject, type: string) =>
  asArray(node["@type"]).some((t) => t === type);

/** Pulls the raw JSON-LD script bodies out of an HTML page. */
export const extractJsonLdBlocks = (html: string): string[] => {
  const blocks: string[] = [];
  // Only ever moves forward, so no page can make it slow.
  const open = /<script\b/gi;
  const close = /<\/script>/gi;
  while (open.exec(html)) {
    const body = html.indexOf(">", open.lastIndex) + 1;
    if (body === 0) {
      break;
    }
    const tag = html.slice(open.lastIndex, body);
    open.lastIndex = body;
    if (/type\s*=\s*["']?application\/ld\+json/i.test(tag)) {
      close.lastIndex = body;
      const end = close.exec(html);
      if (!end) {
        break;
      }
      blocks.push(html.slice(body, end.index));
      open.lastIndex = close.lastIndex;
    }
  }
  return blocks;
};

/** Finds the first Recipe, wherever a site nests it (arrays, @graph, mainEntity). */
const findRecipeNode = (blocks: string[]): JsonObject | null => {
  const visit = (node: unknown, depth: number): JsonObject | null => {
    if (depth > 6) {
      return null;
    }
    if (Array.isArray(node)) {
      for (const child of node) {
        const found = visit(child, depth + 1);
        if (found) {
          return found;
        }
      }
      return null;
    }
    if (!isObject(node)) {
      return null;
    }
    if (hasType(node, "Recipe")) {
      return node;
    }
    return (
      visit(node["@graph"], depth + 1) ?? visit(node.mainEntity, depth + 1)
    );
  };

  for (const block of blocks) {
    try {
      const found = visit(JSON.parse(block.trim()), 0);
      if (found) {
        return found;
      }
    } catch {
      // A malformed block on the page; another one may hold the recipe.
    }
  }
  return null;
};

const stepText = (node: Json): string[] => {
  if (typeof node === "string") {
    // Some sites put every step into one string separated by newlines.
    return node.split(/\n+/).map(cleanText).filter(Boolean);
  }
  if (!isObject(node) || hasType(node, "HowToTip")) {
    return [];
  }
  const text = cleanText(node.text) || cleanText(node.name);
  return text ? [text] : [];
};

const readSections = (instructions: Json | undefined) => {
  const sections: ImportedRecipe["sections"] = [];
  const loose: string[] = [];
  for (const item of asArray(instructions)) {
    if (isObject(item) && hasType(item, "HowToSection")) {
      const steps = asArray(item.itemListElement).flatMap(stepText);
      if (steps.length > 0) {
        const name = cleanText(item.name).replace(/:$/, "");
        sections.push({ name: name || undefined, steps });
      }
    } else {
      loose.push(...stepText(item));
    }
  }
  if (loose.length > 0) {
    sections.unshift({ steps: loose });
  }
  return sections;
};

const readImage = (image: Json | undefined, pageUrl: string) => {
  const first = asArray(image)[0];
  const raw = isObject(first) ? (first.url ?? first.contentUrl) : first;
  if (typeof raw !== "string" || !raw) {
    return undefined;
  }
  try {
    const url = new URL(raw, pageUrl);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
};

/** "PT1H10M" → "1 hr 10 min"; anything else is shown as the site wrote it. */
export const formatDuration = (value: unknown): string | undefined => {
  const text = cleanText(value);
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:[\d.]+S)?)?$/i.exec(
    text,
  );
  if (!match) {
    return text || undefined;
  }
  const total =
    (Number(match[1] ?? 0) * 24 + Number(match[2] ?? 0)) * 60 +
    Number(match[3] ?? 0);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const parts = [hours && `${hours} hr`, minutes && `${minutes} min`].filter(
    Boolean,
  );
  return parts.length > 0 ? parts.join(" ") : undefined;
};

const readYield = (value: Json | undefined) => {
  const values = asArray(value).map(cleanText).filter(Boolean);
  const count = values.find((v) => /^\d+$/.test(v));
  return count ? `Serves ${count}` : values[0];
};

const readTags = (node: JsonObject) => {
  const tags = [node.recipeCuisine, node.recipeCategory]
    .flatMap((value) => asArray(value))
    .flatMap((value) => cleanText(value).split(","))
    .map((tag) => tag.trim().toLowerCase())
    // Some sites fill these with SEO phrases such as "chicken breast cuisine".
    .filter(
      (tag) => tag.length > 0 && tag.length <= 24 && !/ cuisine$/.test(tag),
    );
  return [...new Set(tags)].slice(0, 4);
};

/** Null when none of the blocks holds a usable recipe. */
export const parseRecipeJsonLd = (
  blocks: string[],
  pageUrl: string,
): ImportedRecipe | null => {
  const node = findRecipeNode(blocks);
  if (!node) {
    return null;
  }
  const recipe: ImportedRecipe = {
    title: cleanText(node.name),
    description: cleanText(node.description) || undefined,
    imageURL: readImage(node.image, pageUrl),
    ingredients: asArray(node.recipeIngredient ?? node.ingredients)
      .map(cleanIngredient)
      .filter(Boolean),
    sections: readSections(node.recipeInstructions),
    yield: readYield(node.recipeYield),
    totalTime: formatDuration(node.totalTime ?? node.cookTime),
    tags: readTags(node),
  };
  return recipe.title &&
    (recipe.ingredients.length > 0 || recipe.sections.length > 0)
    ? recipe
    : null;
};

/** Matches the layout of recipes written in Book Cook's editor. */
export const toRecipeMarkdown = (recipe: ImportedRecipe): string => {
  const blocks: string[] = [];
  if (recipe.description) {
    blocks.push(recipe.description);
  }
  const facts = [recipe.yield, recipe.totalTime].filter(Boolean);
  if (facts.length > 0) {
    blocks.push(facts.join(" · "));
  }
  if (recipe.ingredients.length > 0) {
    blocks.push(
      "# Ingredients",
      recipe.ingredients.map((item) => `- ${item}`).join("\n"),
    );
  }
  if (recipe.sections.length > 0) {
    blocks.push("# Steps");
    for (const section of recipe.sections) {
      if (section.name) {
        blocks.push(`## ${section.name}`);
      }
      blocks.push(
        section.steps.map((step, index) => `${index + 1}. ${step}`).join("\n"),
      );
    }
  }
  return blocks.join("\n\n");
};
