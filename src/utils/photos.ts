/** Where our photos are kept, see workers/photos. */
export const PHOTOS_URL = "https://photos.book-cook.workers.dev";

/** Longest sides of the two sizes each photo is kept in. */
export const SMALL_PHOTO_SIDE = 640;
export const LARGE_PHOTO_SIDE = 1280;

export const smallPhoto = (url: string): string =>
  url.replace(/\.webp$/, "-small.webp");

const loader = ({ src, width }: { src: string; width: number }): string =>
  width > SMALL_PHOTO_SIDE ? src : smallPhoto(src);

/**
 * How an `Image` loads a photo: ours in the size that fits, and any other, such
 * as one linked from a recipe site, straight from its host.
 */
export const photoSource = (
  src: string,
): { loader: typeof loader } | { unoptimized: true } =>
  src.startsWith(`${PHOTOS_URL}/`) ? { loader } : { unoptimized: true };
