import { generateObject, jsonSchema } from "ai";
import { z } from "zod";

import type { ImportedRecipe } from "./parseRecipe";
import { getAiModel } from "../ai/model";

const MAX_TEXT_CHARS = 20_000;

const aiRecipeSchema = z.object({
  isRecipe: z.boolean(),
  title: z.string(),
  description: z.string().optional(),
  ingredients: z.array(z.string()),
  sections: z.array(
    z.object({ name: z.string().optional(), steps: z.array(z.string()) }),
  ),
  yield: z.string().optional(),
  totalTime: z.string().optional(),
});

const AI_JSON_SCHEMA = jsonSchema({
  type: "object",
  properties: {
    isRecipe: {
      type: "boolean",
      description: "False when the text does not contain a recipe.",
    },
    title: { type: "string" },
    description: {
      type: "string",
      description: "One or two sentences from the source, if it has them.",
    },
    ingredients: {
      type: "array",
      items: { type: "string" },
      description: "One ingredient per item, quantities as written.",
    },
    sections: {
      type: "array",
      description: "Steps, grouped only when the source groups them.",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          steps: { type: "array", items: { type: "string" } },
        },
        required: ["steps"],
      },
    },
    yield: { type: "string", description: 'For example "Serves 4".' },
    totalTime: { type: "string", description: 'For example "45 min".' },
  },
  required: ["isRecipe", "title", "ingredients", "sections"],
});

/** Visible text of a page, without scripts, styles or markup. */
export const htmlToText = (html: string): string =>
  html
    .replace(/<(script|style|noscript|svg|nav|footer|header)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/li|\/h\d|\/div)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

export const isAiConfigured = () =>
  Boolean(process.env.OPENAI_API_KEY ?? process.env.GEMINI_API_KEY);

/**
 * Last resort for pages without structured recipe data (blogs, pasted
 * text). Only copies what the text says; never invents a recipe.
 */
export const extractRecipeWithAi = async (
  text: string,
): Promise<ImportedRecipe | null> => {
  const { object } = await generateObject({
    model: getAiModel(),
    schema: AI_JSON_SCHEMA,
    temperature: 0,
    system:
      "You extract a single cooking recipe from web page text. Copy the title, ingredients and steps faithfully; do not invent, translate or embellish. Ignore comments, ads and navigation. If there is no recipe, set isRecipe to false.",
    prompt: text.slice(0, MAX_TEXT_CHARS),
  });
  const parsed = aiRecipeSchema.safeParse(object);
  if (!parsed.success || !parsed.data.isRecipe || !parsed.data.title) {
    return null;
  }
  const { isRecipe: _isRecipe, ...recipe } = parsed.data;
  return {
    ...recipe,
    sections: recipe.sections.filter((section) => section.steps.length > 0),
    tags: [],
  };
};
