import { PutObjectCommand } from "@aws-sdk/client-s3";

import { fetchPublic } from "./publicFetch";

import { r2, R2_BUCKET, R2_PUBLIC_URL } from "../../lib/r2";
import { randomUUID } from "node:crypto";

const MAX_BYTES = 10 * 1024 * 1024;

const startsWith = (bytes: Buffer, signature: number[], at = 0) =>
  signature.every((byte, index) => bytes[at + index] === byte);

const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

/**
 * The format from the file's own bytes rather than the server's header, which
 * is often missing or wrong, and which must never let SVG or HTML through.
 */
export const sniffImage = (
  bytes: Buffer,
): { type: string; extension: string } | null => {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return { type: "image/jpeg", extension: "jpg" };
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { type: "image/png", extension: "png" };
  }
  if (startsWith(bytes, ascii("GIF8"))) {
    return { type: "image/gif", extension: "gif" };
  }
  if (startsWith(bytes, ascii("RIFF")) && startsWith(bytes, ascii("WEBP"), 8)) {
    return { type: "image/webp", extension: "webp" };
  }
  if (
    startsWith(bytes, ascii("ftyp"), 4) &&
    (startsWith(bytes, ascii("avif"), 8) || startsWith(bytes, ascii("avis"), 8))
  ) {
    return { type: "image/avif", extension: "avif" };
  }
  return null;
};

/**
 * Copies an imported recipe's photo into our own storage, so it keeps loading
 * after the source site moves it, blocks hotlinking, or serves it over http.
 * Returns undefined when the photo can't be copied; the caller keeps the link.
 */
export const rehostImage = async (
  imageUrl: string,
  { owner, pageUrl }: { owner: string; pageUrl: string },
): Promise<string | undefined> => {
  try {
    const fetched = await fetchPublic(imageUrl, {
      accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
      maxBytes: MAX_BYTES,
      // Hotlink protection usually only lets the site's own pages through.
      referer: pageUrl,
    });
    if (!fetched.ok || fetched.truncated) {
      return undefined;
    }
    const image = sniffImage(fetched.bytes);
    if (!image) {
      return undefined;
    }
    const key = `uploads/public/imports/${owner}/${randomUUID()}.${image.extension}`;
    await r2.send(
      new PutObjectCommand({
        Bucket: R2_BUCKET,
        Key: key,
        Body: fetched.bytes,
        ContentType: image.type,
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );
    return `${R2_PUBLIC_URL}/${key}`;
  } catch (error) {
    console.error("[recipe import] couldn't copy image", error);
    return undefined;
  }
};
