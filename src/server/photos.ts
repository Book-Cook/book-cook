import type { Db } from "mongodb";
import sharp from "sharp";

import {
  LARGE_PHOTO_SIDE,
  PHOTOS_URL,
  SMALL_PHOTO_SIDE,
  smallPhoto,
} from "../utils/photos";

import { randomUUID } from "node:crypto";

const PHOTO_STARTS = [
  /^\xff\xd8\xff/, // JPEG
  /^\x89PNG\r\n/,
  /^GIF8/,
  /^RIFF[^]{4}WEBP/,
  /^[^]{4}ftypavi[fs]/,
];

/**
 * By the file's own bytes, as its name and type are only claims. Keeps SVG,
 * which can hold scripts and links, away from the resizer.
 */
export const isPhoto = (bytes: Buffer): boolean => {
  const start = bytes.toString("latin1", 0, 16);
  return PHOTO_STARTS.some((format) => format.test(start));
};

const send = async (url: string, init: RequestInit): Promise<Response> => {
  const reply = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.PHOTOS_SECRET}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!reply.ok) {
    throw new Error(`Photo storage replied ${reply.status}`);
  }
  return reply;
};

/**
 * Stores a photo in both sizes and returns its address. Re-encoding also drops
 * what a camera adds, such as where the photo was taken.
 */
export const storePhoto = async (
  bytes: Buffer,
  owner: string,
): Promise<string> => {
  const url = `${PHOTOS_URL}/${owner}/${randomUUID()}.webp`;
  await Promise.all(
    [
      { to: url, side: LARGE_PHOTO_SIDE },
      { to: smallPhoto(url), side: SMALL_PHOTO_SIDE },
    ].map(async ({ to, side }) => {
      const body = await sharp(bytes)
        .rotate()
        .resize(side, side, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 75 })
        .toBuffer();
      await send(to, { method: "PUT", body: new Uint8Array(body) });
    }),
  );
  return url;
};

/**
 * Deletes a closed account's photos, except those in copies other people made
 * of its recipes: a copy shows the same photo.
 */
export const deletePhotos = async (db: Db, owner: string): Promise<void> => {
  const folder = `${PHOTOS_URL}/${owner}/`;
  const copies = await db
    .collection<{ imageURL: string }>("recipes")
    .find({ imageURL: { $regex: `^${folder}` } })
    .project<{ imageURL: string }>({ imageURL: 1 })
    .toArray();
  const keep = copies
    .flatMap(({ imageURL }) => [imageURL, smallPhoto(imageURL)])
    .map((url) => url.slice(PHOTOS_URL.length + 1));
  let cursor: string | null = "";
  while (cursor !== null) {
    const reply = await send(`${folder}?cursor=${encodeURIComponent(cursor)}`, {
      method: "DELETE",
      body: JSON.stringify({ keep }),
    });
    ({ cursor } = (await reply.json()) as { cursor: string | null });
  }
};
