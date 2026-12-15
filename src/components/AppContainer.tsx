import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { SessionProvider, useSession } from "next-auth/react";

import { AppShell } from "./AppShell";
import { RecipeSortProvider } from "../context/RecipeSortProvider";
import { SearchBoxProvider } from "../context/SearchBoxProvider";
import { useIdleImport } from "../hooks/useIdleImport";
import { clearSignedInState, setSignedInHint } from "../utils/appCache";

const loadToast = () => import("./Toast/Toast").then((m) => m.Toast);

// The toast host (sonner) only matters once the user does something, so it
// loads when the browser is idle after the first paint instead of adding to
// the JavaScript that runs before the recipes show.
const IdleToast = (): React.ReactElement | null => {
  const [Toast] = useIdleImport(loadToast);
  return Toast ? <Toast /> : null;
};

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
export const AppContainer: React.FC<{ children?: React.ReactNode }> = ({
  children,
}) => (
  <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>
    <SessionSync />
    <SearchBoxProvider>
      <RecipeSortProvider>
        <IdleToast />
        <AppShell>{children}</AppShell>
      </RecipeSortProvider>
    </SearchBoxProvider>
  </SessionProvider>
);
