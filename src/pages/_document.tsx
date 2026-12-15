import { Html, Head, Main, NextScript } from "next/document";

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
      <Head>
        {/* eslint-disable-next-line react/no-danger */}
        <script dangerouslySetInnerHTML={{ __html: signedInRedirectScript }} />
        <meta name="application-name" content="Book Cook" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Book Cook" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="theme-color" content="#e1d7ff" />
        {/* Preconnect to Google OAuth and avatar CDN for faster sign-in */}
        <link rel="preconnect" href="https://accounts.google.com" />
        <link
          rel="preconnect"
          href="https://lh3.googleusercontent.com"
          crossOrigin="anonymous"
        />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="shortcut icon" href="/icons/favicon.ico" />
        <link
          rel="icon"
          type="image/png"
          sizes="96x96"
          href="/icons/favicon-96x96.png"
        />
      </Head>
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
