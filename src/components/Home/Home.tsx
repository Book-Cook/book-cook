import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import { dayName } from "./dayName";
import styles from "./Home.module.css";
import { type Meal, MealCard } from "./MealCard";
import { Button } from "../Button";
import { ShelfSkeleton } from "../Community/RecipeShelf";
import { cooksUnderway } from "../CookMode/useCookSession";
import { isRecipeItem } from "../Plan/planApi";
import { addDays, formatDay } from "../Plan/planDates";
import { PlanThumb } from "../Plan/PlanThumb";
import { usePlanRange } from "../Plan/usePlan";
import { useToday } from "../Plan/useToday";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadKitchen = () =>
  import("./HomeKitchen").then((module) => module.HomeKitchen);

const MAX_NEXT = 4;

/** What to cook today, what comes next, and what is waiting to be used. */
export const Home = () => {
  const router = useRouter();
  const hydrated = useHydrated();
  const signedIn = useSession().status === "authenticated";
  const now = useToday();
  const plan = usePlanRange(now, addDays(now, 6), signedIn);
  const recipes = useQuery({ ...recipeTextsQueryOptions, enabled: signedIn });
  const [Kitchen] = useIdleImport(loadKitchen);
  const [underway] = useState(cooksUnderway);

  const isLoading =
    !hydrated ||
    (plan.isPending && !plan.isError && plan.fetchStatus !== "paused");
  const days = plan.data ?? [];
  const today = days.find(({ date }) => date === now)?.items ?? [];
  const planned = today.filter(isRecipeItem).flatMap<Meal>((item) =>
    item.recipe
      ? [
          {
            key: item.id,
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
      ? [{ key: id, recipeId: id, recipe, scale, isUnderway: true }]
      : [];
  });
  const meals = [...unplanned, ...planned].sort(
    (a, b) => Number(b.isUnderway) - Number(a.isUnderway),
  );
  const notes = today.flatMap((item) => (isRecipeItem(item) ? [] : [item]));
  const next = days
    .filter(({ date }) => date > now)
    .flatMap(({ date, items }) =>
      items.flatMap((item) =>
        isRecipeItem(item) && item.recipe
          ? [{ ...item, recipe: item.recipe, date }]
          : [],
      ),
    )
    .slice(0, MAX_NEXT);

  return (
    <div className={styles.page}>
      <header>
        <PageTitle className={styles.title}>Today</PageTitle>
        <p className={styles.date}>
          {hydrated &&
            formatDay(now, { weekday: "long", month: "long", day: "numeric" })}
        </p>
      </header>

      {isLoading && (
        <div className={styles.loading} aria-busy="true" aria-label="Loading" />
      )}
      {!isLoading && !plan.data && (
        <div className={styles.empty} role="status">
          <span>Couldn&apos;t load your plan.</span>
          <Button variant="secondary" onClick={() => void plan.refetch()}>
            Retry
          </Button>
        </div>
      )}
      {meals.length > 0 && !isLoading && (
        <div className={styles.meals}>
          {meals.map((meal) => (
            <MealCard key={meal.key} meal={meal} />
          ))}
        </div>
      )}
      {notes.length > 0 && (
        <ul className={styles.notes}>
          {notes.map(({ id, note }) => (
            <li key={id}>{note}</li>
          ))}
        </ul>
      )}
      {plan.data && !isLoading && meals.length === 0 && notes.length === 0 && (
        <div className={styles.empty}>
          <span>Nothing planned for today.</span>
          <Button onClick={() => void router.push("/plan")}>Plan a meal</Button>
        </div>
      )}

      {!isLoading && next.length > 0 && (
        <section>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Coming up</h2>
            <Link href="/plan" className={styles.more}>
              Plan
            </Link>
          </div>
          <ul className={styles.next}>
            {next.map(({ id, recipeId, recipe, date }) => (
              <li key={id}>
                <Link href={`/recipes/${recipeId}`} className={styles.nextMeal}>
                  <PlanThumb recipe={recipe} />
                  <span className={styles.nextText}>
                    <span className={styles.nextTitle}>
                      {recipe.title || "Untitled Recipe"}
                    </span>
                    <span className={styles.when}>{dayName(date, now)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {Kitchen && recipes.data ? (
        <Kitchen />
      ) : (
        !recipes.isError && <ShelfSkeleton />
      )}
      {recipes.data?.length === 0 && (
        <div className={styles.empty}>
          <span>You have no recipes yet.</span>
          <Button
            variant="secondary"
            onClick={() => void router.push("/community")}
          >
            Browse Community
          </Button>
        </div>
      )}
    </div>
  );
};
