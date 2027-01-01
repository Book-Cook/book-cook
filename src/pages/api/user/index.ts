import { DeleteObjectsCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import type { Session } from "next-auth";

import { r2, R2_BUCKET } from "src/lib/r2";
import { refreshPublicPage } from "src/server/publicPages";
import { tagsIn } from "src/server/shelves";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

import { getMongoClient } from "../../../clients/mongo";

/** Deletes every photo stored for this person. */
const deletePhotos = async (userId: string): Promise<void> => {
  for (const folder of ["public", "public/imports", "pending"]) {
    let more = true;
    while (more) {
      const { Contents: files = [], IsTruncated } = await r2.send(
        new ListObjectsV2Command({
          Bucket: R2_BUCKET,
          Prefix: `uploads/${folder}/${userId}/`,
        }),
      );
      if (files.length > 0) {
        await r2.send(
          new DeleteObjectsCommand({
            Bucket: R2_BUCKET,
            Delete: { Objects: files.map(({ Key }) => ({ Key })), Quiet: true },
          }),
        );
      }
      more = IsTruncated === true && files.length > 0;
    }
  }
};

type ResponseData = { message: string };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ResponseData>,
) {
  if (req.method !== "DELETE") {
    res.setHeader("Allow", ["DELETE"]);
    return res.status(405).json({ message: "Method not allowed" });
  }

  const session: Session | null = await getServerSession(req, res, authOptions);

  if (!session?.user?.id || !session?.user?.email) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  try {
    const client = await getMongoClient();
    const db = await getDb();

    // Start a session for transaction
    const mongoSession = client.startSession();
    let shared: string[] = [];

    try {
      await mongoSession.withTransaction(async () => {
        // Copies others made stay theirs, but no longer name this person.
        const own = await db
          .collection("recipes")
          .find(
            { owner: session.user.id },
            {
              projection: { publishedAt: 1, isPublic: 1, hasLink: 1 },
              session: mongoSession,
            },
          )
          .toArray();
        // The rest have no public page: unsharing one removes it.
        shared = own
          .filter(
            ({ publishedAt, isPublic, hasLink }) =>
              Boolean(publishedAt) || isPublic === true || hasLink === true,
          )
          .map(({ _id }) => _id.toString());
        await db
          .collection("recipes")
          .updateMany(
            { "copiedFrom.id": { $in: own.map(({ _id }) => _id.toString()) } },
            { $unset: { "copiedFrom.name": "" } },
            { session: mongoSession },
          );

        // Delete all recipes owned by the user
        await db
          .collection("recipes")
          .deleteMany({ owner: session?.user?.id }, { session: mongoSession });

        // `collections` and `savedRecipes` hold data from retired features.
        for (const name of [
          "mealPlans",
          "groceries",
          "collections",
          "savedRecipes",
          "recipe_reports",
          "recipe_views",
          "recipe_ratings",
          "recipe_cooks",
          "follows",
          "collection_edits",
        ]) {
          await db
            .collection(name)
            .deleteMany({ userId: session.user.id }, { session: mongoSession });
        }

        await tagsIn(db).updateMany(
          { $or: [{ cooks: session.user.id }, { "fans.by": session.user.id }] },
          { $pull: { cooks: session.user.id, fans: { by: session.user.id } } },
          { session: mongoSession },
        );
        await db
          .collection("follows")
          .deleteMany({ cook: session.user.id }, { session: mongoSession });

        // Remove user from any sharedWithUsers arrays
        await db.collection("users").updateMany(
          { sharedWithUsers: session.user?.email },
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          { $pull: { sharedWithUsers: session?.user?.email } } as any,
          { session: mongoSession },
        );

        // Delete the user document
        const result = await db
          .collection("users")
          .deleteOne({ email: session.user?.email }, { session: mongoSession });

        if (!result.deletedCount) {
          throw new Error("User not found");
        }
      });

      // The account is gone either way, so a storage failure only leaves files.
      await deletePhotos(session.user.id).catch((error) =>
        console.error("Failed to delete a closed account's photos:", error),
      );

      for (const id of shared) {
        await refreshPublicPage(res, id);
      }

      // Sign out the user (client-side will need to handle this)
      res.status(200).json({ message: "Account deleted successfully" });
    } finally {
      await mongoSession.endSession();
    }
  } catch (error) {
    console.error("Failed to delete account:", error);
    res.status(500).json({ message: "Failed to delete account" });
  }
}
