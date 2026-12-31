import { useState } from "react";

import { isOwnImage } from "../utils/isOwnImage";

type PhotoProps = {
  src: string;
  unoptimized: boolean;
  referrerPolicy: "no-referrer";
  onError: () => void;
};

/** For an `Image` of a recipe. Undefined without a photo, or if it fails. */
export const useRecipePhoto = (src?: string): PhotoProps | undefined => {
  // Kept by address, so a new photo gets a fresh attempt.
  const [broken, setBroken] = useState<string>();
  return src && src !== broken
    ? {
        src,
        unoptimized: !isOwnImage(src),
        referrerPolicy: "no-referrer",
        onError: () => setBroken(src),
      }
    : undefined;
};
