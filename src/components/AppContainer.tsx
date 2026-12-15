import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { SessionProvider, useSession } from "next-auth/react";

import { AppShell } from "./AppShell";
import { Toast } from "./Toast";
import { RecipeSortProvider } from "../context/RecipeSortProvider";
import { SearchBoxProvider } from "../context/SearchBoxProvider";
import { clearSignedInState, setSignedInHint } from "../utils/appCache";

// Keeps the signed-in hint and the persisted query cache in step with the
// real session, so an expired session never shows another account's recipes
// or redirects into a loop.
const SessionSync = (): null => {
  const { status } = useSession();
  const queryClient = useQueryClient();
  React.useEffect(() => {
    if (status === "authenticated") {
      setSignedInHint();
    } else if (status === "unauthenticated") {
      queryClient.clear();
      void clearSignedInState();
    }
  }, [status, queryClient]);
  return null;
};

// AppShell is imported statically: deferring it left the server emitting an
// empty <div id="__next">, so nothing painted until the JS had loaded.
// Toast is static too. Splitting it out saved no bytes -- every page loads it
// -- and cost three extra requests in a second waterfall after hydration.
export const AppContainer: React.FC<{ children?: React.ReactNode }> = ({
  children,
}) => (
  <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>
    <SessionSync />
    <SearchBoxProvider>
      <RecipeSortProvider>
        <Toast />
        <AppShell>{children}</AppShell>
      </RecipeSortProvider>
    </SearchBoxProvider>
  </SessionProvider>
);
