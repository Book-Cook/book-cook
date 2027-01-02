import * as React from "react";
import { type Query, QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import type { AppProps } from "next/app";
import { Inter } from "next/font/google";
import Head from "next/head";

import { AppContainer } from "../components/AppContainer";
import { ThemeProvider } from "../components/Theme/ThemeProvider";
import { useAppTheme } from "../hooks/useAppTheme";
import { queryCachePersister } from "../utils/appCache";
import { SITE_URL } from "../utils/publicSite";
import { seedEarlyQueries } from "../utils/seedEarlyQueries";
import "../styles/global.css";

const DESCRIPTION = "Save recipes, plan meals, and cook step by step.";

/** Pages about one recipe or cook name themselves. */
const PAGE_NAMES: Record<string, string> = {
  "/home": "Home",
  "/recipes": "Recipes",
  "/community": "Community",
  "/plan": "Plan",
  "/groceries": "Groceries",
  "/pantry": "Pantry",
  "/settings": "Settings",
  "/import": "Import a recipe",
  "/stats": "Stats",
};

// Self-hosted Inter, exposed as --font-inter on :root so portalled
// content (menus, dialogs) outside the React tree also picks it up.
const inter = Inter({ subsets: ["latin"], display: "swap" });

// Restored from IndexedDB on the next open so lists paint before the network
// answers. Bump the buster whenever a cached response shape changes.
const persistOptions = {
  persister: queryCachePersister,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  buster: "v1",
  dehydrateOptions: {
    // By default a failed refresh, such as one made offline, drops the answer
    // already saved.
    shouldDehydrateQuery: ({ state, queryKey }: Query): boolean =>
      state.data !== undefined &&
      // Never needed offline, and may be thousands of recipes.
      !(queryKey[0] === "community" && queryKey[1] === "list"),
  },
};

const queryClientOptions = {
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      // Must outlive the persisted cache's maxAge, or restored queries are
      // garbage-collected before anything reads them.
      gcTime: 7 * 24 * 60 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnMount: true,
    },
    mutations: {
      retry: 1,
    },
  },
};

export default function App(props: AppProps): React.ReactElement {
  const { Component, pageProps, router } = props;
  const pageName = PAGE_NAMES[router.pathname];
  const [queryClient] = React.useState(() => {
    const client = new QueryClient(queryClientOptions);
    seedEarlyQueries(client);
    return client;
  });
  const { theme, setTheme } = useAppTheme();

  return (
    <>
      <Head>
        <title>{pageName ? `${pageName} · Book Cook` : "Book Cook"}</title>
        {/* Reaches under the notch and home bar, where the insets are known. */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <meta key="description" name="description" content={DESCRIPTION} />
        <meta key="og:type" property="og:type" content="website" />
        <meta key="og:title" property="og:title" content="Book Cook" />
        <meta
          key="og:description"
          property="og:description"
          content={DESCRIPTION}
        />
        <meta
          key="og:image"
          property="og:image"
          content={`${SITE_URL}/icons/book-cook-512.png`}
        />
        <meta property="og:site_name" content="Book Cook" />
        <meta key="twitter:card" name="twitter:card" content="summary" />
        <style>{`:root { --font-inter: ${inter.style.fontFamily}; }`}</style>
      </Head>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={persistOptions}
      >
        <ThemeProvider theme={theme} setTheme={setTheme}>
          <AppContainer>
            <Component {...pageProps} />
          </AppContainer>
        </ThemeProvider>
      </PersistQueryClientProvider>
    </>
  );
}
