import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { readCook, setFollow } from "src/server/cooks";
import { isRateLimited } from "src/server/rateLimit";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

const bodySchema = z.object({ isFollowing: z.boolean() });

/** GET reads what a cook's page says about them. POST follows or unfollows. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", ["GET", "POST"]);
    return res.status(405).json({ message: "Method not allowed" });
  }
  const { id } = req.query;
  if (typeof id !== "string" || !/^[a-f\d]{24}$/.test(id)) {
    return res.status(400).json({ message: "Invalid cook ID" });
  }
  try {
    const session = await getServerSession(req, res, authOptions);
    const viewer = session?.user?.id;
    if (!viewer) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const db = await getDb();
    const cook = await readCook(db, id, viewer);
    if (!cook) {
      return res.status(404).json({ message: "Cook not found" });
    }
    if (req.method === "GET") {
      res.setHeader("Cache-Control", "private, no-cache");
      return res.status(200).json(cook);
    }
    const body = bodySchema.safeParse(req.body);
    if (!body.success || cook.isYou) {
      return res.status(400).json({ message: "Invalid request body." });
    }
    if (await isRateLimited("follow", viewer)) {
      return res
        .status(429)
        .json({ message: "That's a lot at once. Try again in an hour." });
    }
    await setFollow(db, id, viewer, body.data.isFollowing);
    return res.status(200).json({});
  } catch (error) {
    console.error("Failed to handle a cook:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
