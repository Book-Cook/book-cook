/** Share sheets put the link in `url`, `text` or `title` depending on the app. */
export const findUrl = (...candidates: unknown[]): string | null => {
  for (const candidate of candidates) {
    if (typeof candidate !== "string") {
      continue;
    }
    const match = /https?:\/\/[^\s<>"']+/i.exec(candidate);
    if (match) {
      return match[0];
    }
  }
  return null;
};

/** True when pasted text is nothing but one link. */
export const isSingleUrl = (text: string) => {
  const trimmed = text.trim();
  return /^https?:\/\/\S+$/i.test(trimmed) && findUrl(trimmed) === trimmed;
};
