import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import styles from "./Home.module.css";
import { HomeHero } from "./HomeHero";
import { Button } from "../Button";
import { ShelfSkeleton } from "../Community/RecipeShelf";
import { cooksUnderway } from "../CookMode/useCookSession";
import { isRecipeItem, pictureOf, type PlannedRecipe } from "../Plan/planApi";
import { addDays, formatDay } from "../Plan/planDates";
import { PlanThumb } from "../Plan/PlanThumb";
import { usePlanRange } from "../Plan/usePlan";
import { useToday } from "../Plan/useToday";
import { SectionHeader } from "../SectionHeader/SectionHeader";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadKitchen = () => import("./HomeKitchen");
const loadSheets = () => import("../Plan/PlanSheets");

type Meal = {
  id: string;
  title: string;
  href: string;
  picture: PlannedRecipe;
  /** Cooks it; absent for a meal without a recipe. */
  cookHref?: string;
  /** Left part-way through. */
  isStarted?: boolean;
};

const recipeMeal = (
  id: string,
  recipe: PlannedRecipe,
  scale: number,
): Meal => ({
  id,
  title: recipe.title || "Untitled Recipe",
  href: `/recipes/${id}`,
  picture: recipe,
  cookHref: `/recipes/${id}?cook=${scale}`,
});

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

  const today = plan.data?.find(({ date }) => date === now)?.items ?? [];
  const planned = today.flatMap<Meal>((item) => {
    const picture = pictureOf(item);
    // One whose recipe was deleted has nothing to show.
    if (!picture) {
      return [];
    }
    return isRecipeItem(item)
      ? [recipeMeal(item.recipeId, picture, item.scale)]
      : [{ id: item.id, title: item.note, href: "/plan", picture }];
  });
  const started = underway.flatMap<Meal>(({ id, scale }) => {
    const recipe =
      recipes.data?.find(({ _id }) => _id === id) ??
      planned.find((meal) => meal.id === id)?.picture;
    return recipe
      ? [{ ...recipeMeal(id, recipe, scale), isStarted: true }]
      : [];
  });
  // Each recipe once, those being cooked first.
  const meals = [...started, ...planned].filter(
    ({ id }, index, all) => all.findIndex((meal) => meal.id === id) === index,
  );
  const only = meals.length === 1 && meals[0].cookHref ? meals[0] : undefined;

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
          {only && (
            <HomeHero
              label={only.isStarted ? "Still cooking" : "Today"}
              title={only.title}
              href={only.href}
              imageURL={only.picture.imageURL}
              emoji={(only.picture.emoji ?? "") || "🍲"}
            >
              <Button
                variant="primary"
                size="lg"
                onClick={() => only.cookHref && void router.push(only.cookHref)}
              >
                {only.isStarted ? "Continue cooking" : "Start cooking"}
              </Button>
            </HomeHero>
          )}
          {meals.length > 0 && !only && (
            <section aria-label="Today">
              <SectionHeader name="Today" />
              <ul className={styles.meals}>
                {meals.map(
                  ({ id, title, href, picture, cookHref, isStarted }) => (
                    <li key={id} className={styles.meal}>
                      <PlanThumb recipe={picture} size={64} />
                      <div className={styles.mealText}>
                        <Link href={href} className={styles.mealTitle}>
                          {title}
                        </Link>
                        {isStarted && (
                          <span className={styles.mealState}>
                            Still cooking
                          </span>
                        )}
                      </div>
                      {cookHref && (
                        <Button
                          variant={isStarted ? "primary" : "secondary"}
                          className={styles.mealAction}
                          aria-label={`${isStarted ? "Continue" : "Start"} cooking ${title}`}
                          onClick={() => void router.push(cookHref)}
                        >
                          {isStarted ? "Continue" : "Start"}
                        </Button>
                      )}
                    </li>
                  ),
                )}
              </ul>
            </section>
          )}
          {meals.length === 0 && (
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
