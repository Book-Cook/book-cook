import type { ImportRecipePayload } from "../clientToServer/post/importRecipe";

export const IMPORT_PATH = "/import";
const HASH_KEY = "#import=";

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

/** A JS string literal that cannot close the surrounding code or tag. */
const toScriptString = (value: string) =>
  JSON.stringify(value).replace(
    /[<>/\u2028\u2029]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

/** True when pasted text is nothing but one link. */
export const isSingleUrl = (text: string) => {
  const trimmed = text.trim();
  return /^https?:\/\/\S+$/i.test(trimmed) && findUrl(trimmed) === trimmed;
};

/**
 * Runs on the recipe page itself, in the user's browser: it sends the page's
 * recipe data (or its text) to Book Cook, so sites that block servers still
 * import. The data travels in the URL fragment, which never reaches a server.
 */
export const buildBookmarklet = (origin: string) =>
  `javascript:(()=>{const b=[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>s.textContent).filter(t=>/Recipe/.test(t));const p={url:location.href,jsonLd:b};if(!b.length)p.text=document.body.innerText.slice(0,40000);window.open(${toScriptString(
    origin + IMPORT_PATH + HASH_KEY,
  )}+encodeURIComponent(JSON.stringify(p)),"_blank")})()`;

/** Reads what the bookmarklet sent, if this page was opened by it. */
export const readBookmarkletPayload = (
  hash: string,
): ImportRecipePayload | null => {
  if (!hash.startsWith(HASH_KEY)) {
    return null;
  }
  try {
    const payload: unknown = JSON.parse(
      decodeURIComponent(hash.slice(HASH_KEY.length)),
    );
    if (
      typeof payload !== "object" ||
      payload === null ||
      typeof (payload as { url?: unknown }).url !== "string"
    ) {
      return null;
    }
    const { url, jsonLd, text } = payload as Record<string, unknown>;
    return {
      url: url as string,
      jsonLd: Array.isArray(jsonLd)
        ? jsonLd.filter((block): block is string => typeof block === "string")
        : undefined,
      text: typeof text === "string" ? text : undefined,
    };
  } catch {
    return null;
  }
};
