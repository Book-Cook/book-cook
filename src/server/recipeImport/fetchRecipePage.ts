import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export type FetchedPage =
  | { ok: true; html: string; url: string }
  | { ok: false; reason: "blocked" | "unreachable" };

const TIMEOUT_MS = 10_000;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;

// Some sites let a named bot in but block a browser that fails their
// fingerprint check, and others only serve browsers, so both are tried.
const USER_AGENTS = [
  "Mozilla/5.0 (compatible; BookCookImporter/1.0; +https://book-cook.vercel.app)",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
];

const isPrivateIPv4 = (ip: string) => {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
};

const isPrivateAddress = (ip: string) => {
  if (isIP(ip) === 4) {
    return isPrivateIPv4(ip);
  }
  const lower = ip.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (mapped) {
    return isPrivateIPv4(mapped[1]);
  }
  return (
    lower === "::" ||
    lower === "::1" ||
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe80")
  );
};

/** Only public web pages: the server must never be pointed at its own network. */
export const isFetchableUrl = async (raw: string): Promise<URL | null> => {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    (url.port && url.port !== "80" && url.port !== "443") ||
    url.username ||
    url.password
  ) {
    return null;
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  try {
    const addresses = isIP(host)
      ? [{ address: host }]
      : await lookup(host, { all: true });
    return addresses.length > 0 &&
      addresses.every(({ address }) => !isPrivateAddress(address))
      ? url
      : null;
  } catch {
    return null;
  }
};

const readCapped = async (response: Response) => {
  const reader = response.body?.getReader();
  if (!reader) {
    return "";
  }
  const decoder = new TextDecoder();
  let html = "";
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    bytes += value.byteLength;
    html += decoder.decode(value, { stream: true });
    if (bytes > MAX_BYTES) {
      await reader.cancel();
      break;
    }
  }
  return html + decoder.decode();
};

const fetchAs = async (
  start: string,
  userAgent: string,
): Promise<FetchedPage | { ok: false; reason: "retry" }> => {
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await isFetchableUrl(current);
    if (!url) {
      return { ok: false, reason: "unreachable" };
    }
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "user-agent": userAgent,
        accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9",
      },
    });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      current = new URL(location, url).href;
      continue;
    }
    if ([401, 403, 429, 503].includes(response.status)) {
      return { ok: false, reason: "retry" };
    }
    if (!response.ok) {
      return { ok: false, reason: "unreachable" };
    }
    return { ok: true, html: await readCapped(response), url: url.href };
  }
  return { ok: false, reason: "unreachable" };
};

export const fetchRecipePage = async (url: string): Promise<FetchedPage> => {
  try {
    for (const userAgent of USER_AGENTS) {
      const page = await fetchAs(url, userAgent);
      if (page.ok || page.reason !== "retry") {
        return page;
      }
    }
    return { ok: false, reason: "blocked" };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
};
