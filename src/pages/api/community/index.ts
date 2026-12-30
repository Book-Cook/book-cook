import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { listCommunity, readCursor } from "src/server/community";
import { CATEGORIES } from "src/utils/communityCategories";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

const querySchema = z.object({
  search: z.string().trim().max(100).default(""),
  // Several, as "Dinner,Quick".
  category: z
    .string()
    .default("")
    .transform((names) => names.split(",").filter(Boolean))
    .pipe(z.array(z.enum(CATEGORIES)).max(CATEGORIES.length)),
  sort: z.enum(["popular", "new"]).default("popular"),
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
    const { category: categories, ...rest } = query.data;
    const page = await listCommunity(await getDb(), session.user.id, {
      ...rest,
      categories,
    });
    // A recipe must be gone the moment its cook stops sharing it.
    res.setHeader("Cache-Control", "private, no-cache");
    return res.status(200).json(page);
  } catch (error) {
    console.error("Failed to list shared recipes:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
