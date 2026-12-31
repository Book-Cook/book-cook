import { toast } from "./toast";

/** Opens the phone's own share menu, or copies the link and says so. */
export const sendLink = async (
  url: string,
  title: string,
  copied = "Link copied",
): Promise<void> => {
  if (
    typeof navigator.share === "function" &&
    window.matchMedia("(pointer: coarse)").matches
  ) {
    // Rejects when it is closed without sending.
    await navigator.share({ title, url }).catch(() => undefined);
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast.success(copied);
  } catch {
    toast.error("Couldn't copy the link.");
  }
};
