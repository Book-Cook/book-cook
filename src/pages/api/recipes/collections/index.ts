import type { NextApiRequest, NextApiResponse } from "next";
import type { Session } from "next-auth";
import { getServerSession } from "next-auth";

import { recentUseOf } from "src/server/taste";
import { collectionsOf, type Tagged } from "src/utils/collections";
import { getDb } from "src/utils/db";

import { authOptions } from "../../auth/[...nextauth]";

/**
 * Lists the tags across the recipes the user can see (their own
 * plus those shared with them), scoped the same way as GET /api/recipes.
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
): Promise<void> {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res
      .status(405)
      .json({ message: `Method ${req.method} not allowed` });
  }

  const session: Session | null = await getServerSession(req, res, authOptions);
  if (!session?.user?.id || !session.user.email) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const db = await getDb();

    const owners = [session.user.id];

    try {
      // Owners are stored by user id, so shared collections are matched by
      // the sharing user's _id rather than their email
      const sharedOwners = await db
        .collection("users")
        .find(
          { sharedWithUsers: session.user.email },
          { projection: { _id: 1 } },
        )
        .map((user) => user._id.toString())
        .toArray();

      owners.push(...sharedOwners);
    } catch (dbError) {
      console.error("Error fetching shared owners:", dbError);
      // Own collections are still returned; shared ones are skipped on error.
    }

    const [recipes, used] = await Promise.all([
      db
        .collection<Tagged & { owner: string }>("recipes")
        .find(
          { owner: { $in: owners }, "tags.0": { $exists: true } },
          {
            projection: { tags: 1 },
          },
        )
        .toArray(),
      recentUseOf(db, session.user.id),
    ]);

    return res
      .status(200)
      .json(collectionsOf(recipes, (name) => used.get(name)));
  } catch (error) {
    console.error("Failed to fetch collections:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
