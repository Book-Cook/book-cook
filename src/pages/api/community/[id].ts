import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { addShared, readShared, reportShared } from "src/server/community";
import { isRateLimited } from "src/server/rateLimit";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

const bodySchema = z.object({ action: z.enum(["add", "report"]) });

/** GET reads a shared recipe, signed in or not. POST adds or reports it. */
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
        ? res.status(200).json(recipe)
        : res.status(404).json({ message: "Recipe not found" });
    }

    if (!viewer) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const body = bodySchema.safeParse(req.body);
    if (!body.success) {
      return res.status(400).json({ message: "Invalid request body." });
    }
    const isReport = body.data.action === "report";
    if (await isRateLimited(isReport ? "report" : "copy", viewer)) {
      return res
        .status(429)
        .json({ message: "That's a lot at once. Try again in an hour." });
    }
    if (isReport) {
      if (!(await readShared(db, recipeId))) {
        return res.status(404).json({ message: "Recipe not found" });
      }
      await reportShared(db, recipeId, viewer);
      return res.status(200).json({ message: "Reported" });
    }
    const added = await addShared(db, recipeId, viewer);
    return added
      ? res.status(200).json({ recipeId: added })
      : res.status(404).json({ message: "Recipe not found" });
  } catch (error) {
    console.error("Failed to handle a shared recipe:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
