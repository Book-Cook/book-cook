import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { listCommunity, readCursor } from "src/server/community";
import { isTagName } from "src/utils/communityTags";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

const MAX_TAGS = 10;

const querySchema = z.object({
  search: z.string().trim().max(100).default(""),
  // Several, as "dinner,quick".
  tags: z
    .string()
    .default("")
    .transform((names) => names.split(",").filter(Boolean))
    .pipe(z.array(z.string().refine(isTagName)).max(MAX_TAGS)),
  sort: z.enum(["trending", "top", "new"]).default("trending"),
  from: z.enum(["following", "picks"]).optional(),
  cook: z
    .string()
    .regex(/^[a-f\d]{24}$/)
    .optional(),
  after: z
    .string()
    .transform(readCursor)
    .refine((cursor) => cursor !== undefined)
    .optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** The recipes cooks have shared, a page at a time. */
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
  const query = querySchema.safeParse(req.query);
  if (!query.success) {
    return res.status(400).json({ message: "Invalid query parameters." });
  }
  try {
    const page = await listCommunity(
      await getDb(),
      session.user.id,
      query.data,
    );
    // A recipe must be gone the moment its cook stops sharing it.
    res.setHeader("Cache-Control", "private, no-cache");
    return res.status(200).json(page);
  } catch (error) {
    console.error("Failed to list shared recipes:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
