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
  /** Left part-way through. */
  isStarted?: boolean;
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
  const planned = today.flatMap<Meal>((item) =>
    isRecipeItem(item) && item.recipe
      ? [{ id: item.recipeId, recipe: item.recipe, scale: item.scale }]
      : [],
  );
  const started = underway.flatMap<Meal>(({ id, scale }) => {
    const recipe =
      recipes.data?.find(({ _id }) => _id === id) ??
      planned.find((meal) => meal.id === id)?.recipe;
    return recipe ? [{ id, recipe, scale, isStarted: true }] : [];
  });
  // Each recipe once, those being cooked first.
  const meals = [...started, ...planned].filter(
    ({ id }, index, all) => all.findIndex((meal) => meal.id === id) === index,
  );
  const notes = today.filter((item) => !isRecipeItem(item)).map(titleOf);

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
          {meals.length > 0 && (
            <div className={styles.today}>
              {meals.map(({ id, recipe, scale, isStarted }) => (
                <HomeHero
                  key={id}
                  label={isStarted ? "Still cooking" : "Today"}
                  title={recipe.title || "Untitled Recipe"}
                  href={`/recipes/${id}`}
                  imageURL={recipe.imageURL}
                  emoji={(recipe.emoji ?? "") || "🍲"}
                >
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() =>
                      void router.push(`/recipes/${id}?cook=${scale}`)
                    }
                  >
                    {isStarted ? "Continue cooking" : "Start cooking"}
                  </Button>
                </HomeHero>
              ))}
            </div>
          )}
          {meals.length > 0 && notes.length > 0 && (
            <p className={styles.notes}>Also today: {notes.join(", ")}</p>
          )}
          {meals.length === 0 && notes.length > 0 && (
            <HomeHero label="Today" title={notes.join(", ")} href="/plan" />
          )}
          {meals.length === 0 && notes.length === 0 && (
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
