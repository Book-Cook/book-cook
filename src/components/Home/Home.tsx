import { useState } from "react";
import { ShuffleIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/router";
import { useSession } from "next-auth/react";

import { communityFrontQueryOptions } from "src/clientToServer/fetch/community";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import styles from "./Home.module.css";
import { HomeHero } from "./HomeHero";
import hero from "./HomeHero.module.css";
import { ideasFor } from "./ideas";
import { WeekStrip } from "./WeekStrip";
import { Button } from "../Button";
import { ShelfSkeleton } from "../Community/RecipeShelf";
import { cooksUnderway } from "../CookMode/useCookSession";
import { isRecipeItem, newItemId, type PlannedRecipe } from "../Plan/planApi";
import { addDays, formatDay } from "../Plan/planDates";
import { PlanThumb } from "../Plan/PlanThumb";
import { usePlanChange, usePlanRange } from "../Plan/usePlan";
import { useToday } from "../Plan/useToday";
import { PageTitle } from "../Typography";

import { useHydrated } from "../../hooks/useHydrated";
import { useIdleImport } from "../../hooks/useIdleImport";

const loadKitchen = () =>
  import("./HomeKitchen").then((module) => module.HomeKitchen);

type Meal = {
  key: string;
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

/** What to cook today, the week ahead, and more to cook after that. */
export const Home = () => {
  const router = useRouter();
  const hydrated = useHydrated();
  const session = useSession();
  const signedIn = session.status === "authenticated";
  const firstName = session.data?.user?.name?.split(" ")[0];
  const now = useToday();
  const plan = usePlanRange(now, addDays(now, 6), signedIn);
  const changePlan = usePlanChange();
  const recipes = useQuery({ ...recipeTextsQueryOptions, enabled: signedIn });
  const [Kitchen] = useIdleImport(loadKitchen);
  const [underway] = useState(cooksUnderway);
  const [skipped, setSkipped] = useState(0);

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
  const [meal, ...others] = [...unplanned, ...planned].sort(
    (a, b) => Number(b.isUnderway) - Number(a.isUnderway),
  );
  const notes = today.flatMap((item) => (isRecipeItem(item) ? [] : [item]));

  const ideas = ideasFor(
    recipes.data ?? [],
    now,
    new Set(
      days.flatMap(({ items }) =>
        items.filter(isRecipeItem).map(({ recipeId }) => recipeId),
      ),
    ),
  );
  const idea = ideas.at(skipped % Math.max(ideas.length, 1));
  // With none of their own to show yet, one from Community.
  const needsCommunity =
    signedIn && !recipes.isPending && !meal && ideas.length === 0;
  const front = useQuery({
    ...communityFrontQueryOptions,
    enabled: needsCommunity,
  });
  const shared = front.data?.hero;

  const isWaiting =
    !hydrated ||
    (plan.isPending && !plan.isError && plan.fetchStatus !== "paused") ||
    (!meal &&
      ((recipes.isPending && recipes.fetchStatus !== "paused") ||
        (needsCommunity && front.isLoading)));

  const cook = (id: string, scale = 1) =>
    void router.push(`/recipes/${id}?cook=${scale}`);

  const lead = (): React.ReactNode => {
    if (isWaiting) {
      return (
        <div className={hero.hero} aria-busy="true" aria-label="Loading" />
      );
    }
    if (meal) {
      const { recipeId, recipe, scale, isUnderway } = meal;
      return (
        <HomeHero
          recipe={recipe}
          label={isUnderway ? "Still cooking" : "On the menu today"}
          href={`/recipes/${recipeId}`}
        >
          <Button
            variant="primary"
            size="lg"
            className={hero.main}
            onClick={() => cook(recipeId, scale)}
          >
            {isUnderway ? "Continue cooking" : "Start cooking"}
          </Button>
        </HomeHero>
      );
    }
    if (idea) {
      return (
        <HomeHero
          recipe={idea}
          label="An idea for today"
          href={`/recipes/${idea._id}`}
        >
          <Button
            variant="primary"
            size="lg"
            className={hero.main}
            onClick={() => cook(idea._id)}
          >
            Start cooking
          </Button>
          {plan.data && (
            <Button
              variant="secondary"
              size="lg"
              className={hero.quiet}
              onClick={() => {
                const { _id: recipeId, title, emoji, imageURL } = idea;
                changePlan({
                  type: "add",
                  date: now,
                  item: {
                    id: newItemId(),
                    recipeId,
                    scale: 1,
                    recipe: { title, emoji, imageURL },
                  },
                });
              }}
            >
              Add to today
            </Button>
          )}
          {ideas.length > 1 && (
            <Button
              variant="secondary"
              size="lg"
              className={`${hero.quiet} ${hero.another}`}
              aria-label="Another idea"
              onClick={() => setSkipped(skipped + 1)}
            >
              <ShuffleIcon size={18} />
            </Button>
          )}
        </HomeHero>
      );
    }
    return shared ? (
      <HomeHero
        recipe={shared}
        label="From Community"
        href={`/community/${shared._id}`}
      >
        <Button
          variant="primary"
          size="lg"
          className={hero.main}
          onClick={() => void router.push(`/community/${shared._id}`)}
        >
          See recipe
        </Button>
      </HomeHero>
    ) : null;
  };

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

      {lead()}

      {(others.length > 0 || notes.length > 0) && (
        <section>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Also today</h2>
          </div>
          <ul className={styles.also}>
            {others.map(({ key, recipeId, recipe }) => (
              <li key={key}>
                <Link href={`/recipes/${recipeId}`} className={styles.alsoItem}>
                  <PlanThumb recipe={recipe} />
                  <span className={styles.alsoTitle}>
                    {recipe.title || "Untitled Recipe"}
                  </span>
                </Link>
              </li>
            ))}
            {notes.map(({ id, note }) => (
              <li key={id} className={styles.alsoItem}>
                <PlanThumb note />
                <span className={styles.alsoTitle}>{note}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>This week</h2>
          {plan.isError && !plan.data ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void plan.refetch()}
            >
              Couldn&apos;t load. Retry
            </Button>
          ) : (
            <Link href="/plan" className={styles.more}>
              Plan
            </Link>
          )}
        </div>
        {hydrated ? (
          <WeekStrip now={now} days={plan.data} />
        ) : (
          <div className={styles.weekSpace} />
        )}
      </section>

      {Kitchen && !recipes.isPending ? <Kitchen /> : <ShelfSkeleton />}
    </div>
  );
};
