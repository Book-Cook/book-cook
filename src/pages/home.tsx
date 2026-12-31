import { useSession } from "next-auth/react";

import { Unauthorized } from "../components/FallbackScreens";
import { Home } from "../components/Home/Home";

export default function HomePage() {
  const { status } = useSession();
  if (status === "unauthenticated") {
    return <Unauthorized />;
  }
  return <Home />;
}
