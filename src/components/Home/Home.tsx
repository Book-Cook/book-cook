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
import { isRecipeItem, type PlannedRecipe, titleOf } from "../Plan/planApi";
import { addDays, formatDay } from "../Plan/planDates";
import { usePlanRange } from "../Plan/usePlan";
import { useToday } from "../Plan/useToday";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadKitchen = () => import("./HomeKitchen");
const loadSheets = () => import("../Plan/PlanSheets");

type Meal = {
  id: string;
  recipe: PlannedRecipe;
  scale: number;
};

const greeting = (): string => {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 12) {
    return "Good morning";
  }
  return hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
};

/** A glance at today: what to eat, what is coming up, then recipes. */
export const Home = () => {
  const router = useRouter();
  const hydrated = useHydrated();
  const session = useSession();
  const signedIn = session.status === "authenticated";
  const firstName = session.data?.user?.name?.split(" ")[0];
  const now = useToday();
  const plan = usePlanRange(now, addDays(now, 6), signedIn);
  const recipes = useQuery({ ...recipeTextsQueryOptions, enabled: signedIn });
  const [kitchen] = useIdleImport(loadKitchen);
  const [underway] = useState(cooksUnderway);

  const [sheets, requestSheets] = useIdleImport(loadSheets);
  const [isAdding, setIsAdding] = useState(false);

  // One whose recipe was deleted has nothing to show.
  const today = (
    plan.data?.find(({ date }) => date === now)?.items ?? []
  ).filter((item) => !isRecipeItem(item) || item.recipe);
  const started = underway.flatMap<Meal>(({ id, scale }) => {
    const recipe =
      recipes.data?.find(({ _id }) => _id === id) ??
      today.filter(isRecipeItem).find(({ recipeId }) => recipeId === id)
        ?.recipe;
    return recipe ? [{ id, recipe, scale }] : [];
  })[0];
  const first = today.find(isRecipeItem) ?? today.at(0);
  const planned =
    first && isRecipeItem(first) && first.recipe
      ? { id: first.recipeId, recipe: first.recipe, scale: first.scale }
      : undefined;
  const meal = started ?? planned;
  const others = today.filter((item) =>
    started
      ? !isRecipeItem(item) || item.recipeId !== started.id
      : item !== first,
  );
  const also =
    others.length > 0 ? `With ${others.map(titleOf).join(", ")}` : undefined;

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
              label={started ? "Still cooking" : "Today"}
              title={meal.recipe.title || "Untitled Recipe"}
              also={started ? undefined : also}
              href={`/recipes/${meal.id}`}
              imageURL={meal.recipe.imageURL}
              emoji={(meal.recipe.emoji ?? "") || "🍲"}
            >
              <Button
                variant="primary"
                size="lg"
                onClick={() =>
                  void router.push(`/recipes/${meal.id}?cook=${meal.scale}`)
                }
              >
                {started ? "Continue cooking" : "Start cooking"}
              </Button>
            </HomeHero>
          )}
          {!meal && first && (
            <HomeHero
              label="Today"
              title={titleOf(first)}
              also={also}
              href="/plan"
            />
          )}
          {!meal && !first && (
            <HomeHero
              label="Today"
              title={
                plan.data ? "Nothing planned yet" : "Couldn't load your plan"
              }
            >
              <Button
                variant="primary"
                size="lg"
                onClick={() => {
                  if (plan.data) {
                    requestSheets();
                    setIsAdding(true);
                  } else {
                    void plan.refetch();
                  }
                }}
              >
                {plan.data ? "Plan a meal" : "Try again"}
              </Button>
            </HomeHero>
          )}
          {sheets && isAdding && (
            <sheets.AddToDaySheet
              date={now}
              onClose={() => setIsAdding(false)}
            />
          )}
          <div className={styles.glance}>
            {kitchen && <kitchen.HomeGlance plan={plan.data} />}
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
