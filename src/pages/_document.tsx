import { Html, Main, NextScript } from "next/document";

import { InlineCssHead } from "../utils/InlineCssHead";
import { recipesEarlyFetchScript } from "../utils/recipesEarlyFetchScript";
import { sidebarPreferenceScript } from "../utils/sidebarPreference";
import { SIGNED_IN_HINT_KEY } from "../utils/signedInHint";

// Runs before React hydrates — sets data-theme on <html> so there is zero
// flash of wrong theme for users who have saved light, dark, or system preference.
const themeScript = `
(function(){
  try {
    var t = localStorage.getItem('theme') || 'system';
    if (t === 'system') {
      t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', t);
  } catch(e) {}
})();
`.trim();

// A signed-in user opening `/` (bookmarks, old PWA installs) goes straight to
// their recipes before anything paints, instead of seeing the landing page
// for a whole auth round trip. The hint is cleared whenever the session ends.
const signedInRedirectScript = `
(function(){
  try {
    if (location.pathname === '/' && !location.search && localStorage.getItem('${SIGNED_IN_HINT_KEY}')) {
      location.replace('/recipes');
    }
  } catch(e) {}
})();
`.trim();

export default function Document() {
  return (
    <Html lang="en" suppressHydrationWarning>
      <InlineCssHead>
        {/* eslint-disable-next-line react/no-danger */}
        <script dangerouslySetInnerHTML={{ __html: signedInRedirectScript }} />
        <meta name="application-name" content="Book Cook" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Book Cook" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta
          name="theme-color"
          media="(prefers-color-scheme: dark)"
          content="#111113"
        />
        <meta name="theme-color" content="#ffffff" />
        <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
        <link
          rel="icon"
          type="image/png"
          sizes="96x96"
          href="/icons/favicon-96x96.png"
        />
        <link
          rel="icon"
          type="image/svg+xml"
          sizes="any"
          href="/icons/favicon.svg"
        />
        <link
          rel="apple-touch-icon"
          sizes="180x180"
          href="/apple-touch-icon.png"
        />
        <link rel="manifest" href="/manifest.webmanifest" />
      </InlineCssHead>
      <body>
        {/* eslint-disable-next-line react/no-danger */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* eslint-disable-next-line react/no-danger */}
        <script dangerouslySetInnerHTML={{ __html: sidebarPreferenceScript }} />
        <Main />
        {/* eslint-disable-next-line react/no-danger */}
        <script dangerouslySetInnerHTML={{ __html: recipesEarlyFetchScript }} />
        <NextScript />
      </body>
    </Html>
  );
}
