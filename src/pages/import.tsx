import { useSession } from "next-auth/react";

import { LoadingScreen, Unauthorized } from "../components/FallbackScreens";

/** The share sheet target. AppShell imports the shared link and moves on. */
export default function Import() {
  const { status } = useSession();
  return status === "unauthenticated" ? <Unauthorized /> : <LoadingScreen />;
}
