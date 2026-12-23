import { Head } from "next/document";

import { readFileSync } from "fs";
import path from "path";

type LinkProps = {
  rel?: string;
  href?: string;
  "data-n-g"?: string;
  "data-n-p"?: string;
};

// The folder is spelled out because Next ships every file this path could match
// with the server functions; all of `.next` is over Vercel's size limit.
const readCss = (href: string): string =>
  readFileSync(
    path.join(
      process.cwd(),
      ".next/static/css",
      path.basename(href.split("?")[0]),
    ),
    "utf8",
  );

/**
 * Puts each page's CSS in its HTML, which is built once. As separate files they
 * held back the first paint, and the inline script's requests, for a round trip.
 */
export class InlineCssHead extends Head {
  getCssLinks(
    files: Parameters<Head["getCssLinks"]>[0],
  ): ReturnType<Head["getCssLinks"]> {
    const links = super.getCssLinks(files);
    // Development injects its styles with JavaScript.
    if (process.env.NODE_ENV !== "production" || !links) {
      return links;
    }
    try {
      return links.flatMap((link) => {
        const props = link.props as LinkProps;
        if (props.rel === "preload" || !props.href) {
          return [];
        }
        // Next's client switches page styles by this attribute as you navigate.
        const attributes =
          props["data-n-p"] === undefined
            ? { "data-n-g": "" }
            : { "data-n-href": props.href };
        return (
          <style
            key={link.key}
            {...attributes}
            // eslint-disable-next-line react/no-danger
            dangerouslySetInnerHTML={{ __html: readCss(props.href) }}
          />
        );
      });
    } catch {
      // Rendered where the build's files are absent, such as a server function.
      return links;
    }
  }
}
