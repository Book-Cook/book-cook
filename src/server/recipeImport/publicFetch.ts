import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { isIP, type LookupFunction } from "node:net";
import type { Readable } from "node:stream";
import zlib from "node:zlib";

export type Fetched =
  | {
      ok: true;
      bytes: Buffer;
      /** True when the body was cut off at the size cap. */
      truncated: boolean;
      contentType: string;
      url: string;
    }
  | { ok: false; reason: "blocked" | "unreachable" };

export type FetchOptions = {
  accept: string;
  maxBytes: number;
  referer?: string;
};

const TIMEOUT_MS = 10_000;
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

/** Only public web addresses: the server must never be pointed at its own network. */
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

/**
 * Checked again at connect time, against the address actually dialled, so a
 * hostname that re-resolves to a private address after the first check
 * (DNS rebinding) is still refused.
 */
const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { family: options.family, all: true }).then(
    (addresses) => {
      if (
        addresses.length === 0 ||
        addresses.some(({ address }) => isPrivateAddress(address))
      ) {
        callback(new Error("Refusing to connect to a private address"), "", 0);
      } else if (options.all) {
        callback(null, addresses);
      } else {
        callback(null, addresses[0].address, addresses[0].family);
      }
    },
    (error: NodeJS.ErrnoException) => callback(error, "", 0),
  );
};

type RawResponse = {
  status: number;
  location?: string;
  contentType: string;
  body: Readable;
};

const request = (url: URL, userAgent: string, options: FetchOptions) =>
  new Promise<RawResponse>((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(
      url,
      {
        lookup: publicOnlyLookup,
        timeout: TIMEOUT_MS,
        headers: {
          "user-agent": userAgent,
          accept: options.accept,
          "accept-language": "en-US,en;q=0.9",
          "accept-encoding": "gzip, deflate, br",
          ...(options.referer ? { referer: options.referer } : {}),
        },
      },
      (res) => {
        const encoding = String(res.headers["content-encoding"] ?? "");
        const body: Readable =
          encoding === "gzip"
            ? res.pipe(zlib.createGunzip())
            : encoding === "deflate"
              ? res.pipe(zlib.createInflate())
              : encoding === "br"
                ? res.pipe(zlib.createBrotliDecompress())
                : res;
        resolve({
          status: res.statusCode ?? 0,
          location: res.headers.location,
          contentType: String(res.headers["content-type"] ?? ""),
          body,
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("Timed out")));
    req.on("error", reject);
  });

const readCapped = async (body: Readable, maxBytes: number) => {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of body) {
    const read = Buffer.from(chunk as Uint8Array);
    chunks.push(read);
    bytes += read.byteLength;
    if (bytes > maxBytes) {
      body.destroy();
      return { bytes: Buffer.concat(chunks), truncated: true };
    }
  }
  return { bytes: Buffer.concat(chunks), truncated: false };
};

const fetchAs = async (
  start: string,
  userAgent: string,
  options: FetchOptions,
): Promise<Fetched | { ok: false; reason: "retry" }> => {
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const url = await isFetchableUrl(current);
    if (!url) {
      return { ok: false, reason: "unreachable" };
    }
    const response = await request(url, userAgent, options);
    if (response.status >= 300 && response.status < 400 && response.location) {
      response.body.destroy();
      current = new URL(response.location, url).href;
      continue;
    }
    if ([401, 403, 429, 503].includes(response.status)) {
      response.body.destroy();
      return { ok: false, reason: "retry" };
    }
    if (response.status < 200 || response.status >= 300) {
      response.body.destroy();
      return { ok: false, reason: "unreachable" };
    }
    const read = await readCapped(response.body, options.maxBytes);
    return {
      ok: true,
      ...read,
      contentType: response.contentType,
      url: url.href,
    };
  }
  return { ok: false, reason: "unreachable" };
};

/** GET a public URL, retrying as a browser when a site turns the bot away. */
export const fetchPublic = async (
  url: string,
  options: FetchOptions,
): Promise<Fetched> => {
  try {
    for (const userAgent of USER_AGENTS) {
      const fetched = await fetchAs(url, userAgent, options);
      if (fetched.ok || fetched.reason !== "retry") {
        return fetched;
      }
    }
    return { ok: false, reason: "blocked" };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
};
