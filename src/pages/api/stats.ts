import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";

import { isCurator } from "src/server/signals";
import { readStats, type Stat } from "src/server/stats";
import { getDb } from "src/utils/db";
import { authOptions } from "./auth/[...nextauth]";

/** How much the app is used, for the people who run it. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Stat[] | { message: string }>,
): Promise<void> {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).json({ message: "Method not allowed" });
  }
  try {
    const session = await getServerSession(req, res, authOptions);
    if (!isCurator(session?.user?.email)) {
      return res.status(403).json({ message: "This page is private." });
    }
    res.setHeader("Cache-Control", "private, no-store");
    return res.status(200).json(await readStats(await getDb()));
  } catch (error) {
    console.error("Failed to read stats:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
