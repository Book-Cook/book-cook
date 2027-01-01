import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";
import { z } from "zod";

import { r2, R2_BUCKET, R2_PUBLIC_URL } from "src/lib/r2";
import { sniffImage } from "src/server/recipeImport/rehostImage";
import { MAX_UPLOAD_BYTES } from "src/server/uploadLimits";
import { getDb } from "src/utils/db";
import { authOptions } from "../auth/[...nextauth]";

const bodySchema = z.object({
  key: z.string().min(1).max(500),
  recipeId: z.string().regex(/^[a-f\d]{24}$/i),
});

type ConfirmResponse = { url: string } | { error: string };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ConfirmResponse>,
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const session = await getServerSession(req, res, authOptions);
  if (!session?.user?.id) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body" });
  }

  const { key, recipeId } = parsed.data;

  // Key must belong to this user — prevents confirming another user's pending upload
  const expectedPrefix = `uploads/pending/${session.user.id}/`;
  if (!key.startsWith(expectedPrefix)) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const db = await getDb();
  const own = { _id: new ObjectId(recipeId), owner: session.user.id };
  const notFound = { error: "Recipe not found or you are not the owner." };
  if (
    !(await db.collection("recipes").findOne(own, { projection: { _id: 1 } }))
  ) {
    return res.status(404).json(notFound);
  }

  // Verify the file actually landed in R2 before moving it
  let size: number;
  try {
    const head = await r2.send(
      new HeadObjectCommand({ Bucket: R2_BUCKET, Key: key }),
    );
    size = head.ContentLength ?? 0;
  } catch {
    return res
      .status(400)
      .json({ error: "Upload not found in storage. Please try again." });
  }

  // The size sent to /presign is only a claim; this is the real one.
  if (size > MAX_UPLOAD_BYTES) {
    await r2.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    return res.status(400).json({ error: "File too large (max 10 MB)" });
  }

  // So are its name and type; what it starts with is not.
  const start = await r2.send(
    new GetObjectCommand({ Bucket: R2_BUCKET, Key: key, Range: "bytes=0-31" }),
  );
  const image = sniffImage(
    Buffer.from((await start.Body?.transformToByteArray()) ?? []),
  );
  if (!image) {
    await r2.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: key }));
    return res.status(400).json({ error: "That file isn't a photo." });
  }

  // Move pending → public (copy then delete)
  const publicKey = `${key
    .replace("uploads/pending/", "uploads/public/")
    .replace(/\.[^./]*$/, "")}.${image.extension}`;

  await r2.send(
    new CopyObjectCommand({
      Bucket: R2_BUCKET,
      CopySource: `${R2_BUCKET}/${key}`,
      Key: publicKey,
      ContentType: image.type,
      MetadataDirective: "REPLACE",
    }),
  );

  await r2.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: key }));

  // Update the recipe in MongoDB — only the recipe owner may change the cover
  const imageURL = `${R2_PUBLIC_URL}/${publicKey}`;

  const result = await db
    .collection("recipes")
    .updateOne(own, { $set: { imageURL } });

  if (result.matchedCount === 0) {
    // File already moved to public/ — log for manual cleanup if needed
    return res.status(404).json(notFound);
  }

  return res.status(200).json({ url: imageURL });
}
