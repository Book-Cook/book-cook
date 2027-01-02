import { fetchPublic } from "./publicFetch";
import { isPhoto, storePhoto } from "../photos";

const MAX_BYTES = 10 * 1024 * 1024;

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
    return fetched.ok && !fetched.truncated && isPhoto(fetched.bytes)
      ? ((await storePhoto(fetched.bytes, owner)) ?? undefined)
      : undefined;
  } catch (error) {
    console.error("[recipe import] couldn't copy image", error);
    return undefined;
  }
};
