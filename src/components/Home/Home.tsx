import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import styles from "./Home.module.css";
import { HomeHero } from "./HomeHero";
import { Button } from "../Button";
import { ShelfSkeleton } from "../Community/RecipeShelf";
import { cooksUnderway } from "../CookMode/useCookSession";
import { isRecipeItem, type PlannedRecipe } from "../Plan/planApi";
import { addDays, formatDay } from "../Plan/planDates";
import { PlanDays } from "../Plan/PlanDays";
import { usePlanRange } from "../Plan/usePlan";
import { useToday } from "../Plan/useToday";
import { SectionHeader } from "../SectionHeader/SectionHeader";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadKitchen = () => import("./HomeKitchen");

const DAYS = [0, 1, 2, 3, 4, 5, 6];

type Meal = {
  recipeId: string;
  recipe: PlannedRecipe;
  scale: number;
  /** Left part-way through. */
  isUnderway: boolean;
};

const greeting = (): string => {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 12) {
    return "Good morning";
  }
  return hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
};

/** What is planned, what to buy and what to use up, then recipes to add. */
export const Home = () => {
  const router = useRouter();
  const hydrated = useHydrated();
  const session = useSession();
  const signedIn = session.status === "authenticated";
  const firstName = session.data?.user?.name?.split(" ")[0];
  const now = useToday();
  const plan = usePlanRange(now, addDays(now, 6), signedIn);
  const recipes = useQuery({ ...recipeTextsQueryOptions, enabled: signedIn });
  // Today and tomorrow to add to, then only days with something planned.
  const days = DAYS.map((offset) => addDays(now, offset)).filter(
    (date, index) =>
      index < 2 || plan.data?.find((day) => day.date === date)?.items.length,
  );
  const [kitchen] = useIdleImport(loadKitchen);
  const [underway] = useState(cooksUnderway);

  const planned = (
    plan.data?.find(({ date }) => date === now)?.items ?? []
  ).flatMap<Meal>((item) =>
    isRecipeItem(item) && item.recipe
      ? [
          {
            recipeId: item.recipeId,
            recipe: item.recipe,
            scale: item.scale,
            isUnderway: underway.some(({ id }) => id === item.recipeId),
          },
        ]
      : [],
  );
  const unplanned = underway.flatMap<Meal>(({ id, scale }) => {
    const recipe = recipes.data?.find(({ _id }) => _id === id);
    return recipe && !planned.some(({ recipeId }) => recipeId === id)
      ? [{ recipeId: id, recipe, scale, isUnderway: true }]
      : [];
  });
  const meals = [...unplanned, ...planned];
  const meal = meals.find(({ isUnderway }) => isUnderway) ?? meals.at(0);

  // Until then there may be a meal to show first, which would push the rest.
  const isReady =
    hydrated &&
    (plan.data !== undefined || plan.isError || plan.fetchStatus === "paused");

  return (
    <div className={styles.page}>
      <header>
        <p className={styles.date}>
          {hydrated &&
            formatDay(now, { weekday: "long", month: "long", day: "numeric" })}
        </p>
        <PageTitle className={styles.title}>
          {hydrated
            ? `${greeting()}${firstName ? `, ${firstName}` : ""}`
            : "\u00a0"}
        </PageTitle>
      </header>

      {!isReady && (
        <div className={styles.waiting} aria-busy="true" aria-label="Loading" />
      )}
      {isReady && (
        <>
          {meal && (
            <HomeHero
              recipe={meal.recipe}
              label={meal.isUnderway ? "Still cooking" : "On the menu today"}
              href={`/recipes/${meal.recipeId}`}
            >
              <Button
                variant="primary"
                size="lg"
                onClick={() =>
                  void router.push(
                    `/recipes/${meal.recipeId}?cook=${meal.scale}`,
                  )
                }
              >
                {meal.isUnderway ? "Continue cooking" : "Start cooking"}
              </Button>
            </HomeHero>
          )}
          <div className={styles.columns}>
            <section>
              <SectionHeader name="This week" moreHref="/plan" more="Plan">
                {!plan.data && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void plan.refetch()}
                  >
                    Couldn&apos;t load. Retry
                  </Button>
                )}
              </SectionHeader>
              <PlanDays days={days} data={plan.data} isPending={!plan.data} />
            </section>
            <div className={styles.side}>{kitchen && <kitchen.HomeFood />}</div>
          </div>
          {kitchen && !recipes.isPending ? (
            <kitchen.HomeShelves />
          ) : (
            <ShelfSkeleton />
          )}
        </>
      )}
    </div>
  );
};
