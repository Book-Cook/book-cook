import { useSession } from "next-auth/react";

import { Unauthorized } from "../components/FallbackScreens";
import { SettingsPage } from "../components/Settings";

export default function Settings() {
  const { status } = useSession();
  return status === "unauthenticated" ? <Unauthorized /> : <SettingsPage />;
}
