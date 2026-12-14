import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AppProps } from "next/app";
import { Inter } from "next/font/google";
import Head from "next/head";

import { AppContainer } from "../components/AppContainer";
import { ThemeProvider } from "../components/Theme/ThemeProvider";
import { useAppTheme } from "../hooks/useAppTheme";
import "../styles/global.css";

// Self-hosted Inter, exposed as --font-inter on :root so portalled Radix
// content (menus, dialogs) outside the React tree also picks it up.
const inter = Inter({ subsets: ["latin"], display: "swap" });

const queryClientOptions = {
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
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
  const { Component, pageProps } = props;
  const [queryClient] = React.useState(
    () => new QueryClient(queryClientOptions),
  );
  const { theme, setTheme } = useAppTheme();

  return (
    <>
      <Head>
        <title>Book Cook</title>
        <meta name="title" content="Book Cook" />
        <meta name="description" content="A site for storing recipes." />
        <link
          rel="icon"
          type="image/svg+xml"
          href="/image/Book-Cook-Logo.svg"
        />
        <style>{`:root { --font-inter: ${inter.style.fontFamily}; }`}</style>
      </Head>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme} setTheme={setTheme}>
          <AppContainer>
            <Component {...pageProps} />
          </AppContainer>
        </ThemeProvider>
      </QueryClientProvider>
    </>
  );
}
