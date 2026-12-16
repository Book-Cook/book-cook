import { fetchPublic } from "./publicFetch";

export type FetchedPage =
  | { ok: true; html: string; url: string }
  | { ok: false; reason: "blocked" | "unreachable" };

const MAX_BYTES = 5 * 1024 * 1024;

export const fetchRecipePage = async (url: string): Promise<FetchedPage> => {
  const fetched = await fetchPublic(url, {
    accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
    maxBytes: MAX_BYTES,
  });
  if (!fetched.ok) {
    return fetched;
  }
  // A page cut off at the cap still usually carries its recipe in the head.
  return {
    ok: true,
    html: new TextDecoder().decode(fetched.bytes),
    url: fetched.url,
  };
};
