import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { deleteUser } from "src/server/accounts";
import { readCook, setFollow } from "src/server/cooks";
import { refreshPublicPages } from "src/server/publicPages";
import { isRateLimited } from "src/server/rateLimit";
import { isCurator } from "src/server/signals";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

const bodySchema = z.object({ isFollowing: z.boolean() });

export const config = {
  // A whole cookbook takes a while to remove.
  maxDuration: 60,
};

const METHODS = ["GET", "POST", "DELETE"];

/**
 * GET reads what a cook's page says about them. POST follows or unfollows.
 * DELETE removes a cookbook.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> {
  if (!METHODS.includes(req.method ?? "")) {
    res.setHeader("Allow", METHODS);
    return res.status(405).json({ message: "Method not allowed" });
  }
  const { id } = req.query;
  if (typeof id !== "string" || !/^[a-f\d]{24}$/.test(id)) {
    return res.status(400).json({ message: "Invalid cook ID" });
  }
  try {
    const session = await getServerSession(req, res, authOptions);
    const viewer = session?.user?.id;
    const db = await getDb();
    const cook = await readCook(db, id, viewer);
    if (!cook) {
      return res.status(404).json({ message: "Cook not found" });
    }
    const canRemove = cook.isCookbook && isCurator(session?.user?.email);
    if (req.method === "GET") {
      res.setHeader("Cache-Control", "private, no-cache");
      return res.status(200).json({ ...cook, canRemove });
    }
    if (!viewer) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    if (req.method === "DELETE") {
      if (!canRemove) {
        return res.status(403).json({ message: "Only curators can do that." });
      }
      await refreshPublicPages(res, await deleteUser(id));
      return res.status(200).json({});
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
