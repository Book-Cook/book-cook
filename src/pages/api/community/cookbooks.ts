import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { addToCookbook } from "src/server/cookbooks";
import { isCurator } from "src/server/signals";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

export const config = {
  api: { bodyParser: { sizeLimit: "4mb" } },
  maxDuration: 60,
};

const bodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  recipes: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(500),
        data: z.string().min(1),
      }),
    )
    .min(1)
    .max(100),
});

/** POST publishes recipes in Community under a cookbook's name. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<{ id: string } | { message: string }>,
): Promise<void> {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ message: "Method not allowed" });
  }
  try {
    const session = await getServerSession(req, res, authOptions);
    if (!isCurator(session?.user?.email)) {
      return res.status(403).json({ message: "Only curators can do that." });
    }
    const body = bodySchema.safeParse(req.body);
    if (!body.success) {
      return res.status(400).json({ message: "Invalid request body." });
    }
    const { name, recipes } = body.data;
    const id = await addToCookbook(await getDb(), name, recipes);
    return res.status(200).json({ id });
  } catch (error) {
    console.error("Failed to add to a cookbook:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
