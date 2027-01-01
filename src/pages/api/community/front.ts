import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";

import { readFrontPage } from "src/server/community";
import { isCurator } from "src/server/signals";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

/** Community's front page: a short row of each kind of recipe. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ message: "Method not allowed" });
  }
  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  try {
    const page = await readFrontPage(await getDb(), session.user.id);
    // A recipe must be gone the moment its cook stops sharing it.
    res.setHeader("Cache-Control", "private, no-cache");
    return res
      .status(200)
      .json({ ...page, canAddCookbooks: isCurator(session.user.email) });
  } catch (error) {
    console.error("Failed to read Community's front page:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
