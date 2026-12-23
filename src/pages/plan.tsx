import { useSession } from "next-auth/react";

import { Unauthorized } from "../components/FallbackScreens";
import { PlanWeek } from "../components/Plan/PlanWeek";

export default function Plan() {
  const { status } = useSession();
  if (status === "unauthenticated") {
    return <Unauthorized />;
  }
  return <PlanWeek />;
}
