import filterWebpackStats from "@bundle-stats/plugin-webpack-filter";
import pwa from "@ducanh2912/next-pwa";
import bundleAnalyzer from "@next/bundle-analyzer";
import { withSentryConfig } from "@sentry/nextjs/config";
import { StatsWriterPlugin } from "webpack-stats-plugin";

import { randomUUID } from "crypto";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const enablePWA = process.env.DISABLE_PWA !== "true";

// Every page is static HTML that is the same for everyone. Stored with the
// build it belongs to, so the installed app opens without the network. Every
// recipe shares one page, saved under the address of a new recipe.
const RECIPE_SHELL = "/recipes/new";
const PAGE_SHELLS = [
  "/home",
  "/recipes",
  RECIPE_SHELL,
  "/community",
  "/plan",
  "/groceries",
  "/pantry",
  "/import",
  "/newRecipe",
  "/settings",
];
const shellRevision = randomUUID();

const withPWA = enablePWA
  ? pwa({
      dest: "public",
      disable: process.env.NODE_ENV === "development",
      register: true,
      // `/` is statically prerendered and returns identical HTML to everyone,
      // so the start URL can be precached with the rest of the build output.
      // Leaving this on made next-pwa patch history.replaceState and re-fetch
      // the whole document during hydration purely to seed its start-url cache.
      dynamicStartUrl: false,
      // It reloads the page whenever the connection returns, which would
      // interrupt cooking on patchy wifi. React Query refetches by itself.
      reloadOnOnline: false,
      // Cook timer alerts and version updates. next-pwa only looks in
      // <root>/worker by default.
      customWorkerSrc: "src/worker",
      // Workbox settings only take effect under workboxOptions. They used to
      // sit at the top level, where next-pwa silently ignored them.
      workboxOptions: {
        // A new version deletes the old one's files, which an open page may
        // still need. src/worker switches over between page loads instead.
        skipWaiting: false,
        additionalManifestEntries: PAGE_SHELLS.map((url) => ({
          url,
          revision: shellRevision,
        })),
        // Pages read their own query (?cook, ?week); the HTML is the same.
        ignoreURLParametersMatching: [/.*/],
        navigateFallback: RECIPE_SHELL,
        navigateFallbackAllowlist: [/^\/recipes\/[^/?]+(\?.*)?$/],
        exclude: [
          // Alphabets other than Latin; cached when a page first uses one.
          /static\/media\/.*(?<!\.p)\.woff2$/,
          // next-pwa's defaults, which a custom list replaces
          /\.map$/,
          /^manifest.*\.js$/,
          /middleware-manifest\.json$/,
          // Next 15 emits this file but does not serve it. Precaching it
          // 404'd, which failed the service worker install, so no worker
          // ever ran.
          /dynamic-css-manifest\.json$/,
        ],
        runtimeCaching: [
          {
            // Without a cached session next-auth reports "unauthenticated"
            // offline and bounces the user to the landing page.
            urlPattern: ({ url, sameOrigin }) =>
              sameOrigin && url.pathname === "/api/auth/session",
            handler: "NetworkFirst",
            options: {
              cacheName: "auth-session",
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 1 },
            },
          },
          {
            // Resized profile pictures. The query string defeats the extension
            // rule below, so these were downloaded again on every visit.
            urlPattern: /\/_next\/image\?url=.+$/i,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "next-image",
              expiration: { maxEntries: 40, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
          {
            // Our recipe photos, which never change. Asked for with CORS, as a
            // reply the app can't read counts as megabytes of storage.
            urlPattern: ({ url }) =>
              url.origin === "https://photos.book-cook.workers.dev",
            handler: "CacheFirst",
            options: {
              cacheName: "our-photos",
              fetchOptions: { mode: "cors", credentials: "omit" },
              expiration: { maxEntries: 300, purgeOnQuotaError: true },
            },
          },
          {
            // Photos linked from other sites, straight from their own host. A
            // pattern only matches other hosts from the start of the address,
            // so the extension rule below never applied to them.
            urlPattern: ({ request, sameOrigin }) =>
              !sameOrigin && request.destination === "image",
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "recipe-photos",
              expiration: {
                maxEntries: 40,
                maxAgeSeconds: 30 * 24 * 60 * 60,
                purgeOnQuotaError: true,
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.(?:gstatic)\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-webfonts",
              expiration: {
                maxEntries: 4,
                maxAgeSeconds: 365 * 24 * 60 * 60,
              },
            },
          },
          {
            urlPattern: /\.(?:eot|otf|ttc|ttf|woff|woff2|font.css)$/i,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "static-font-assets",
              expiration: {
                maxEntries: 4,
                maxAgeSeconds: 7 * 24 * 60 * 60,
              },
            },
          },
          {
            urlPattern: /\.(?:jpg|jpeg|gif|png|svg|ico|webp)$/i,
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "static-image-assets",
              expiration: {
                maxEntries: 64,
                maxAgeSeconds: 24 * 60 * 60,
              },
            },
          },
        ],
      },
    })
  : (config) => config;

const SECURITY_HEADERS = [
  // No script rules: _document's inline scripts would each need a hash.
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["@tanstack/query-core"],
  // Bundle (rather than externalize) this ESM-only package on the server.
  // Externalizing it made every importer an async webpack module, which loses
  // next/router's RouterContext during static prerendering. Its CJS entry is a
  // 4.9 MB all-icons monolith, so requiring it is not an option either.
  transpilePackages: ["@phosphor-icons/react"],
  experimental: {
    reactCompiler: {
      target: "19",
    },
  },
  images: {
    // Only for profile pictures; recipe photos are resized when stored.
    minimumCacheTTL: 31 * 24 * 60 * 60,
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  // The name in a shared recipe's link is only for reading.
  rewrites: async () => [
    { source: "/r/:name([^/]+)-:id([a-f\\d]{24})", destination: "/r/:id" },
  ],
  redirects: async () => [
    { source: "/meal-plan", destination: "/plan", permanent: true },
    { source: "/discover", destination: "/community", permanent: true },
    // Only for pages opened from a link: moving around the app skips these.
    { source: "/community/:id", destination: "/r/:id", permanent: true },
    { source: "/collections", destination: "/recipes", permanent: true },
  ],

  webpack: (config, options) => {
    const { dev, isServer } = options;

    config.module.rules.push({
      test: /@phosphor-icons[\\/]react[\\/]dist[\\/]defs[\\/].*\.js$/,
      use: path.resolve(__dirname, "scripts/phosphorWeightsLoader.cjs"),
    });

    if (isServer) {
      // Force synchronous CJS externalization for ESM packages that otherwise become
      // async webpack modules, breaking SSR pre-rendering in Pages Router.
      const FORCE_COMMONJS = [
        "@tanstack/react-query",
        "@tanstack/query-core",
        // Must resolve to the same externalized react-query as the app, or
        // its provider sets a different QueryClient context instance.
        "@tanstack/react-query-persist-client",
        "@tanstack/query-persist-client-core",
        "clsx",
        "sonner",
        // Each of these is ESM-first and turned its importers (AppShell,
        // AppSidebar, ...) into async webpack modules,
        // which lost RouterContext during static prerendering. All ship a CJS
        // main and no "type": "module", so requiring them synchronously is safe.
        // @phosphor-icons/react is deliberately excluded: it sets
        // "type": "module" while its CJS entry is a .js file, so require() of it
        // throws "exports is not defined in ES module scope".
        "next-auth/react",
      ];
      const isForcedCommonJs = (request) => {
        if (FORCE_COMMONJS.includes(request)) {
          return true;
        }
        // The Lexical family is ESM-only and made the whole editor subtree async
        // webpack modules on the server, which lost next/router's RouterContext
        // during static prerendering. Every package ships a CJS entry.
        // @lexical/code is excluded so the PrismJS-stripping alias below still
        // applies -- externalizing it would pull PrismJS back into the build.
        if (
          request === "@lexical/code" ||
          request.startsWith("@lexical/code/")
        ) {
          return false;
        }
        return (
          request === "lexical" ||
          request.startsWith("@lexical/") ||
          // package.json sets "type": "module", so webpack resolved Next's ESM
          // build (next/dist/esm/**) for app code while the Pages Router
          // renderer uses the CJS build. That duplicated
          // router-context.shared-runtime, so every useRouter() call in the app
          // tree read a different context instance than the renderer provided
          // and threw "NextRouter was not mounted" during static prerendering.
          /^next\/(router|document|link|head|image|script|dynamic)$/.test(
            request,
          )
        );
      };

      const existingExternals = Array.isArray(config.externals)
        ? config.externals
        : config.externals
          ? [config.externals]
          : [];
      config.externals = [
        ({ request }, callback) => {
          if (request && isForcedCommonJs(request)) {
            return callback(null, `commonjs ${request}`);
          }
          callback();
        },
        ...existingExternals,
      ];
    }

    // Alias @lexical/code to a stub so PrismJS is not bundled.
    // @lexical/markdown imports @lexical/code for its CODE transformer, but
    // the app only uses HEADING, QUOTE, list and text-format transformers.
    config.resolve.alias = {
      ...config.resolve.alias,
      "@lexical/code": path.resolve(
        __dirname,
        "src/stubs/lexical-code-stub.js",
      ),
      // The browser gets a small session check instead of the whole sign-in
      // library, which it loads on demand.
      ...(!isServer && {
        "next-auth/react$": path.resolve(
          __dirname,
          "src/utils/nextAuthReact.tsx",
        ),
      }),
    };

    if (!dev) {
      config.optimization = {
        ...config.optimization,
        usedExports: true,
        minimize: true,
      };
    }

    if (!dev && !isServer && process.env.ANALYZE === "true") {
      config.plugins.push(
        new StatsWriterPlugin({
          filename: "../.next/analyze/webpack-stats.json",
          stats: {
            preset: "detailed",
            assets: true,
            chunks: true,
            modules: true,
            excludeAssets: [/webpack-stats.json/, /\.map$/],
            excludeModules: [/custom-module.js/],
          },
          transform: (webpackStats) => {
            const filteredSource = filterWebpackStats(webpackStats);
            return JSON.stringify(filteredSource);
          },
        }),
      );
    }
    return config;
  },
};

export default withSentryConfig(withBundleAnalyzer(withPWA(nextConfig)), {
  org: "book-cook",
  project: "book-cook",
  silent: true,
  telemetry: false,
  // Source maps turn a crash back into readable code. Only a build with the
  // token uploads them, and none are published with the site.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
  // Includes code shared between pages, like cook mode; the default skips it.
  widenClientFileUpload: true,
  bundleSizeOptimizations: { excludeDebugStatements: true },
  // Wraps API routes so a report is sent before the server sleeps. Pages and
  // libraries stay as built, which the module handling above depends on.
  autoInstrument: {
    serverFunctions: true,
    middleware: false,
    excludeServerRoutes: [/^\/(?!api\/)/],
  },
  buildTimeInstrumentation: false,
});
