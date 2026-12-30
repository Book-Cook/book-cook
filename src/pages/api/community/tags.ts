import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";

import { findTags } from "src/server/community";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

/** Tags for what is being typed in Community's search. */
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
    const { search } = req.query;
    const typed = typeof search === "string" ? search.slice(0, 40) : "";
    return res.status(200).json(await findTags(await getDb(), typed));
  } catch (error) {
    console.error("Failed to find tags:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
