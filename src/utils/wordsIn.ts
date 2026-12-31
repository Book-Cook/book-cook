/** What a recipe says, however it is spaced, marked up or capitalised. */
export const wordsIn = (data?: string | null): string =>
  (data ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
