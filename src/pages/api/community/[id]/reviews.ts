import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";

import { isShared } from "src/server/community";
import { listReviews, readReviewCursor } from "src/server/reviews";
import { getDb } from "src/utils/db";

import { authOptions } from "../../auth/[...nextauth]";

/** What cooks wrote about a shared recipe, signed in or not. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ message: "Method not allowed" });
  }
  const { id, after } = req.query;
  if (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid recipe ID" });
  }
  const cursor =
    typeof after === "string" ? readReviewCursor(after) : undefined;
  if (after && !cursor) {
    return res.status(400).json({ message: "Invalid query parameters." });
  }
  try {
    const session = await getServerSession(req, res, authOptions);
    const db = await getDb();
    if (!(await isShared(db, id))) {
      return res.status(404).json({ message: "Recipe not found" });
    }
    res.setHeader("Cache-Control", "private, no-cache");
    return res
      .status(200)
      .json(await listReviews(db, new ObjectId(id), session?.user?.id, cursor));
  } catch (error) {
    console.error("Failed to list reviews:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
