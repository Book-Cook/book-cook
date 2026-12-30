import type { QueryClient } from "@tanstack/react-query";
import type { NextRouter } from "next/router";

import { recipeTextsQueryOptions } from "../clientToServer/fetch/recipeTexts";
import { sendGroceries } from "../components/Groceries/useGroceries";
import { planQueryOptions } from "../components/Plan/planApi";
import { addDays, today, weekStartOf } from "../components/Plan/planDates";

let warmed = false;

/**
 * Puts the other pages' code and the cook's own recipes and plan on the device
 * while nothing else is happening, so a tap has nothing left to wait for.
 */
export const warmApp = async (
  router: NextRouter,
  queryClient: QueryClient,
): Promise<void> => {
  if (warmed) {
    return;
  }
  warmed = true;
  const week = weekStartOf(today());
  await Promise.allSettled([
    // Any recipe URL loads the shared recipe page; its module in turn starts
    // the editor download.
    router.prefetch("/recipes/new"),
    router.prefetch("/plan"),
    router.prefetch("/groceries"),
    router.prefetch("/pantry"),
    router.prefetch("/recipes"),
    router.prefetch("/collections"),
    router.prefetch("/community"),
    queryClient.prefetchQuery(planQueryOptions(week, addDays(week, 6))),
    // Ticked off in a shop without signal, last time.
    sendGroceries(queryClient),
  ]);
  // Last, as it is the largest. Refreshed once per app open.
  await queryClient.prefetchQuery(recipeTextsQueryOptions);
};
