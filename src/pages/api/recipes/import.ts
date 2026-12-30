import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { authOptions } from "../auth/[...nextauth]";

import { tagsFor } from "../../../server/autoTags";
import { isRateLimited } from "../../../server/rateLimit";
import {
  normaliseSourceUrl,
  readRecipe,
  rehostImage,
  toRecipeMarkdown,
} from "../../../server/recipeImport";
import type { ImportFailure } from "../../../server/recipeImport";
import { getDb } from "../../../utils/db";

export const config = {
  // Slow recipe sites can take a while to respond.
  maxDuration: 60,
};

const bodySchema = z.object({
  url: z.string().max(4000),
});

export type ImportRecipeResponse =
  | { recipeId: string; existing: boolean }
  | { reason: ImportFailure | "invalid-url"; message: string };

const FAILURE_STATUS: Record<ImportFailure | "invalid-url", number> = {
  "invalid-url": 400,
  blocked: 422,
  unreachable: 422,
  "no-recipe": 422,
};

const FAILURE_MESSAGE: Record<ImportFailure | "invalid-url", string> = {
  "invalid-url": "That doesn't look like a web link.",
  blocked: "This site blocks imports. Copy the recipe in by hand instead.",
  unreachable: "Couldn't open that page.",
  "no-recipe": "Couldn't find a recipe on that page.",
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ImportRecipeResponse | { message: string }>,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res
      .status(405)
      .json({ message: `Method ${req.method} not allowed` });
  }

  const session = await getServerSession(req, res, authOptions);
  const owner = session?.user?.id;
  if (!owner) {
    return res.status(401).json({ message: "Sign in to import recipes." });
  }

  const parsed = bodySchema.safeParse(req.body);
  const sourceUrl = parsed.success ? normaliseSourceUrl(parsed.data.url) : null;
  if (!parsed.success || !sourceUrl) {
    return res.status(FAILURE_STATUS["invalid-url"]).json({
      reason: "invalid-url",
      message: FAILURE_MESSAGE["invalid-url"],
    });
  }

  try {
    const recipes = (await getDb()).collection("recipes");

    const existing = await recipes.findOne(
      { owner, sourceUrl },
      { projection: { _id: 1 } },
    );
    if (existing) {
      return res
        .status(200)
        .json({ recipeId: String(existing._id), existing: true });
    }

    if (await isRateLimited("import", owner)) {
      return res
        .status(429)
        .json({ message: "Too many imports. Try again in an hour." });
    }

    const result = await readRecipe({ ...parsed.data, url: sourceUrl });
    if (!result.ok) {
      return res.status(FAILURE_STATUS[result.reason]).json({
        reason: result.reason,
        message: FAILURE_MESSAGE[result.reason],
      });
    }

    const { recipe } = result;
    const imageURL = recipe.imageURL
      ? ((await rehostImage(recipe.imageURL, { owner, pageUrl: sourceUrl })) ??
        recipe.imageURL)
      : "";
    const title = recipe.title.slice(0, 500);
    const data = toRecipeMarkdown(recipe);
    const inserted = await recipes.insertOne({
      owner,
      isPublic: false,
      title,
      data,
      tags: tagsFor({ title, data, tags: recipe.tags }),
      autoTagged: true,
      createdAt: new Date(),
      emoji: "🍲",
      imageURL,
      sourceUrl,
    });

    return res
      .status(201)
      .json({ recipeId: String(inserted.insertedId), existing: false });
  } catch (error) {
    console.error("[recipe import] failed", error);
    return res.status(500).json({ message: "Import failed. Try again." });
  }
}
