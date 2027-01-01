import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";

import { duplicateRecipe } from "src/server/community";
import { isRateLimited } from "src/server/rateLimit";
import { getDb } from "src/utils/db";

import { authOptions } from "../../auth/[...nextauth]";

/** Makes a second, private copy of one of the cook's own recipes. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ message: "Method not allowed" });
  }
  const { id } = req.query;
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid recipe ID" });
  }
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  try {
    if (await isRateLimited("create", session.user.id)) {
      return res
        .status(429)
        .json({ message: "Too many new recipes. Try again in an hour." });
    }
    const recipe = await duplicateRecipe(
      await getDb(),
      new ObjectId(id),
      session.user.id,
    );
    return recipe
      ? res.status(201).json(recipe)
      : res.status(404).json({ message: "Recipe not found" });
  } catch (error) {
    console.error("Failed to duplicate a recipe:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
