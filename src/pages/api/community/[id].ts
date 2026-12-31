import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { addShared, readShared, reportShared } from "src/server/community";
import { refreshPublicPage } from "src/server/publicPages";
import { isRateLimited } from "src/server/rateLimit";
import { MAX_REVIEW_LENGTH, reportReview } from "src/server/reviews";
import {
  featureShared,
  isCurator,
  rateShared,
  viewShared,
} from "src/server/signals";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["add", "report", "view"]) }),
  z.object({
    action: z.literal("rate"),
    /** 0 takes it back. */
    stars: z.number().int().min(0).max(5),
    /** Empty removes it; absent leaves it. */
    text: z
      .string()
      .trim()
      .max(MAX_REVIEW_LENGTH)
      .transform((text) => text.replace(/\n{3,}/g, "\n\n"))
      .optional(),
  }),
  z.object({
    action: z.literal("reportReview"),
    review: z.string().regex(/^[a-f\d]{24}$/),
  }),
  z.object({ action: z.literal("feature"), isFeatured: z.boolean() }),
]);

/** GET reads a shared recipe, signed in or not. POST does something with it. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", ["GET", "POST"]);
    return res.status(405).json({ message: "Method not allowed" });
  }
  const { id } = req.query;
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid recipe ID" });
  }
  // As stored in a copy's `copiedFrom`.
  const recipeId = new ObjectId(id).toString();

  try {
    const session = await getServerSession(req, res, authOptions);
    const viewer = session?.user?.id;
    const db = await getDb();
    res.setHeader("Cache-Control", "private, no-cache");

    if (req.method === "GET") {
      const recipe = await readShared(db, recipeId, viewer);
      return recipe
        ? res
            .status(200)
            .json({ ...recipe, canFeature: isCurator(session?.user?.email) })
        : res.status(404).json({ message: "Recipe not found" });
    }

    if (!viewer) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const body = bodySchema.safeParse(req.body);
    if (!body.success) {
      return res.status(400).json({ message: "Invalid request body." });
    }
    const _id = new ObjectId(recipeId);
    const { action } = body.data;
    // Counted once however often it is sent.
    if (action === "view") {
      await viewShared(db, _id, viewer);
      return res.status(200).json({});
    }
    if (action === "feature") {
      if (!isCurator(session.user.email)) {
        return res.status(403).json({ message: "Not allowed" });
      }
      return (await featureShared(db, _id, body.data.isFeatured))
        ? res.status(200).json({})
        : res.status(404).json({ message: "Recipe not found" });
    }
    if (
      await isRateLimited(action === "reportReview" ? "report" : action, viewer)
    ) {
      return res
        .status(429)
        .json({ message: "That's a lot at once. Try again in an hour." });
    }
    if (action === "rate") {
      const { stars, text } = body.data;
      return (await rateShared(db, _id, viewer, stars, text))
        ? res.status(200).json({})
        : res.status(404).json({ message: "Recipe not found" });
    }
    if (action === "reportReview") {
      await reportReview(db, _id, new ObjectId(body.data.review), viewer);
      return res.status(200).json({ message: "Reported" });
    }
    if (action === "report") {
      if (!(await readShared(db, recipeId))) {
        return res.status(404).json({ message: "Recipe not found" });
      }
      await reportShared(db, recipeId, viewer);
      // Enough reports hide it.
      await refreshPublicPage(res, recipeId);
      return res.status(200).json({ message: "Reported" });
    }
    const added = await addShared(db, recipeId, viewer);
    return added
      ? res.status(200).json(added)
      : res.status(404).json({ message: "Recipe not found" });
  } catch (error) {
    console.error("Failed to handle a shared recipe:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
