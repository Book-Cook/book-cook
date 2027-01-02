import { LARGE_PHOTO_SIDE } from "src/utils/photos";

/**
 * Shrinks a photo before it is sent, to upload fast on a phone. JPEG, as Safari
 * can't write WebP and quietly makes a huge PNG instead.
 */
export const shrinkPhoto = async (file: File): Promise<Blob> => {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(new Error("Couldn't open that photo. Try a JPEG or PNG."));
      img.src = objectUrl;
    });
    const scale = Math.min(
      1,
      LARGE_PHOTO_SIDE / Math.max(image.width, image.height),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d");
    if (context) {
      // JPEG has no transparency, which would turn black.
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
    }
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("Couldn't read that photo.")),
        "image/jpeg",
        0.85,
      ),
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

/** Stores the photo as the recipe's cover and returns its address. */
export const sendPhoto = (
  photo: Blob,
  recipeId: string,
  onProgress: (percent: number) => void,
): Promise<string> =>
  new Promise((resolve, reject) => {
    // Not fetch, which can't report progress.
    const request = new XMLHttpRequest();
    request.responseType = "json";
    request.upload.onprogress = ({ loaded, total }) =>
      onProgress(Math.round((loaded / total) * 100));
    request.onload = () => {
      const reply = request.response as { url?: string; error?: string } | null;
      if (reply?.url) {
        resolve(reply.url);
      } else {
        reject(
          new Error(reply?.error ?? "Couldn't save the photo. Try again."),
        );
      }
    };
    request.onerror = () =>
      reject(new Error("Couldn't send the photo. Check your connection."));
    request.open("POST", `/api/upload?recipeId=${recipeId}`);
    request.setRequestHeader("Content-Type", "image/jpeg");
    request.send(photo);
  });
