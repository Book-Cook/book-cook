import { SITE_URL } from "./publicSite";
import { whenLoaded } from "./whenLoaded";

type Visit = { type: string; url: string };

declare global {
  interface Window {
    /** Calls made before Vercel's script has loaded, which it then reads. */
    vaq?: unknown[][];
    va?: (...call: unknown[]) => void;
  }
}

/** Which kind of page it was, but not which recipe or what was searched for. */
export const withoutDetails = (visit: Visit): Visit => {
  const { origin, pathname } = new URL(visit.url);
  const page = pathname.replace(/[^/]*[a-f\d]{24}(?=\/|$)/g, "[id]");
  return { ...visit, url: `${origin}${page}` };
};

/** Counts visits with Vercel Web Analytics, which sets no cookies. */
export const startCountingVisits = (): void => {
  if (window.location.origin !== SITE_URL) {
    return;
  }
  whenLoaded(() => {
    window.va = (...call) => (window.vaq ??= []).push(call);
    window.va("beforeSend", withoutDetails);
    const script = document.createElement("script");
    script.src = "/_vercel/insights/script.js";
    script.defer = true;
    document.head.append(script);
  });
};
