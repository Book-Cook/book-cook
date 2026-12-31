import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";

import { findTags } from "src/server/community";
import { isTagName } from "src/utils/communityTags";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

/** Tags for what is being typed, to open or to narrow a list by. */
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
    const read = (name: string, length: number): string => {
      const value = req.query[name];
      return typeof value === "string" ? value.slice(0, length) : "";
    };
    return res.status(200).json(
      await findTags(await getDb(), read("search", 40), {
        search: read("within", 100),
        tags: read("tags", 450).split(",").filter(isTagName).slice(0, 10),
      }),
    );
  } catch (error) {
    console.error("Failed to find tags:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
