import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { SessionProvider, useSession } from "next-auth/react";

import { AppShell } from "./AppShell";
import { ErrorBoundary } from "./ErrorBoundary";
import { RecipeSortProvider } from "../context/RecipeSortProvider";
import { useAppUpdates } from "../hooks/useAppUpdates";
import { useIdleImport, whenIdle } from "../hooks/useIdleImport";
import { clearSignedInState, setSignedInHint } from "../utils/appCache";
import { hasSignedInHint } from "../utils/signedInHint";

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
  const mayHoldPrivate = React.useRef(false);
  React.useEffect(() => {
    mayHoldPrivate.current ||= hasSignedInHint();
    if (status === "authenticated") {
      mayHoldPrivate.current = true;
      setSignedInHint();
    } else if (status === "unauthenticated") {
      document.documentElement.setAttribute("data-visitor", "");
      // What a visitor was shown is anyone's to see, and still on the page.
      if (mayHoldPrivate.current) {
        mayHoldPrivate.current = false;
        queryClient.getMutationCache().clear();
        queryClient.removeQueries({ type: "inactive" });
        // Community stays open: it is read again as anyone sees it.
        void queryClient.resetQueries();
      }
      void clearSignedInState();
    }
  }, [status, queryClient]);
  return null;
};

// Downloads the rest of the app for signed-in cooks once the open page is done.
const WarmUp = (): null => {
  const { status } = useSession();
  const router = useRouter();
  const routerRef = React.useRef(router);
  const queryClient = useQueryClient();
  // A returning cook does not have to wait for the session check.
  const canWarm =
    status === "authenticated" || (status === "loading" && hasSignedInHint());
  React.useEffect(() => {
    if (!canWarm) {
      return undefined;
    }
    return whenIdle(() => {
      import("../utils/warmApp")
        .then(({ warmApp }) => warmApp(routerRef.current, queryClient))
        // Only an optimisation: pages still load what they need themselves.
        .catch(() => undefined);
    });
  }, [canWarm, queryClient]);
  return null;
};

// AppShell is imported statically: deferring it left the server emitting an
// empty <div id="__next">, so nothing painted until the JS had loaded.
export const AppContainer: React.FC<{ children?: React.ReactNode }> = ({
  children,
}) => {
  const { asPath } = useRouter();
  useAppUpdates();
  return (
    <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>
      <SessionSync />
      <WarmUp />
      <RecipeSortProvider>
        <IdleToast />
        <AppShell>
          <ErrorBoundary resetKey={asPath}>{children}</ErrorBoundary>
        </AppShell>
      </RecipeSortProvider>
    </SessionProvider>
  );
};
