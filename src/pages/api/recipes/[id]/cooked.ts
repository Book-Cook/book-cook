import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";

import { recordCooked } from "src/server/taste";
import { getDb } from "src/utils/db";

import { authOptions } from "../../auth/[...nextauth]";

/** Says that a recipe is being cooked, so Community can suggest more like it. */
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
    await recordCooked(await getDb(), new ObjectId(id), session.user.id);
    return res.status(200).json({});
  } catch (error) {
    console.error("Failed to record cooking:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
