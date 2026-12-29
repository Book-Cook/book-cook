import { useSession } from "next-auth/react";

import { Unauthorized } from "../components/FallbackScreens";
import { Groceries } from "../components/Groceries/Groceries";

export default function GroceriesPage() {
  const { status } = useSession();
  if (status === "unauthenticated") {
    return <Unauthorized />;
  }
  return <Groceries />;
}
