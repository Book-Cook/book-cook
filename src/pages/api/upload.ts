import { ObjectId } from "mongodb";
import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth";

import { isPhoto, storePhoto } from "src/server/photos";
import { isRateLimited } from "src/server/rateLimit";
import { getDb } from "src/utils/db";
import { authOptions } from "./auth/[...nextauth]";

// The body is the photo itself. Vercel refuses anything over 4.5 MB.
export const config = { api: { bodyParser: false } };
const MAX_BYTES = 4.5 * 1024 * 1024;

const readBody = async (req: NextApiRequest): Promise<Buffer | null> => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BYTES) {
      return null;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

type UploadResponse = { url: string } | { error: string };

/** Makes the posted photo the cover of `?recipeId=`. */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<UploadResponse>,
): Promise<void> {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const session = await getServerSession(req, res, authOptions);
  const owner = session?.user?.id;
  if (!owner) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { recipeId } = req.query;
  if (typeof recipeId !== "string" || !/^[a-f\d]{24}$/i.test(recipeId)) {
    return res.status(400).json({ error: "Invalid recipe" });
  }

  const recipes = (await getDb()).collection("recipes");
  const own = { _id: new ObjectId(recipeId), owner };
  if (!(await recipes.findOne(own, { projection: { _id: 1 } }))) {
    return res.status(404).json({ error: "Recipe not found" });
  }

  if (await isRateLimited("upload", owner)) {
    return res
      .status(429)
      .json({ error: "Too many uploads. Try again in an hour." });
  }

  const photo = await readBody(req);
  if (!photo) {
    return res.status(413).json({ error: "That photo is too large." });
  }
  if (!isPhoto(photo)) {
    return res.status(400).json({ error: "That file isn't a photo." });
  }

  try {
    const url = await storePhoto(photo, owner);
    if (!url) {
      return res
        .status(429)
        .json({ error: "You've reached the photo limit for now." });
    }
    await recipes.updateOne(own, { $set: { imageURL: url } });
    return res.status(200).json({ url });
  } catch (error) {
    console.error("Failed to store a photo:", error);
    return res
      .status(500)
      .json({ error: "Couldn't save the photo. Try again." });
  }
}
