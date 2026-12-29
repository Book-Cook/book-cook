import { useSession } from "next-auth/react";

import { Unauthorized } from "../components/FallbackScreens";
import { Pantry } from "../components/Pantry/Pantry";

export default function PantryPage() {
  const { status } = useSession();
  if (status === "unauthenticated") {
    return <Unauthorized />;
  }
  return <Pantry />;
}
