import * as React from "react";
import type { Session } from "next-auth";
import type * as NextAuth from "next-auth/react";

import { SESSION_URL, takeEarlyResponse } from "./earlyFetch";
import { hasSignedInHint } from "./signedInHint";

/**
 * Stands in for `next-auth/react` in the browser (see next.config.js). Every
 * page needs to know who is signed in, but the library also brings its
 * sign-in flows and old-browser helpers; those load when they are used.
 */

type SessionState =
  | { data: Session; status: "authenticated" }
  | { data: null; status: "unauthenticated" | "loading" };

const SessionContext = React.createContext<SessionState | undefined>(undefined);

const SIGNED_OUT: SessionState = { data: null, status: "unauthenticated" };
const RETRY_MS = 10_000;

/** Who is signed in, or undefined when the server could not say. */
const fetchSession = async (): Promise<SessionState | undefined> => {
  try {
    const response = await (takeEarlyResponse(SESSION_URL) ??
      fetch(SESSION_URL));
    const session = (await response.json()) as Partial<Session> | null;
    if (!response.ok) {
      return undefined;
    }
    return session?.user
      ? { data: session as Session, status: "authenticated" }
      : SIGNED_OUT;
  } catch {
    return undefined;
  }
};

export const SessionProvider = ({
  children,
}: {
  children?: React.ReactNode;
}): React.ReactElement => {
  const [state, setState] = React.useState<SessionState>({
    data: null,
    status: "loading",
  });
  React.useEffect(() => {
    let retry: number | undefined;
    const check = async (): Promise<void> => {
      window.clearTimeout(retry);
      const answer = await fetchSession();
      // The library counts a failed check as signed out, but signing out also
      // erases the recipes saved on the device. A known cook just waits.
      if (answer || !hasSignedInHint()) {
        setState(answer ?? SIGNED_OUT);
      } else {
        retry = window.setTimeout(() => void check(), RETRY_MS);
      }
    };
    void check();
    // The library announces sign-ins and sign-outs to other tabs this way.
    const onStorage = (event: StorageEvent): void => {
      if (event.key === "nextauth.message" && event.newValue) {
        void check();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearTimeout(retry);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return (
    <SessionContext.Provider value={state}>{children}</SessionContext.Provider>
  );
};

export const useSession = (): SessionState => {
  const state = React.useContext(SessionContext);
  if (!state) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return state;
};

const loadLibrary = (): Promise<typeof NextAuth> =>
  import("../../node_modules/next-auth/react/index.js");

export const signIn = async (
  ...args: Parameters<typeof NextAuth.signIn>
): Promise<unknown> => (await loadLibrary()).signIn(...args);

export const signOut = async (
  ...args: Parameters<typeof NextAuth.signOut>
): Promise<unknown> => (await loadLibrary()).signOut(...args);
