import { fetchJson } from "src/utils";
import type { PlanOp } from "src/utils/mealPlanOps";

export type PlannedRecipe = {
  title: string;
  emoji?: string;
  imageURL?: string;
};

export type PlanRecipeItem = {
  id: string;
  recipeId: string;
  scale: number;
  /** Null when the recipe was deleted or is no longer shared. */
  recipe?: PlannedRecipe | null;
};

/** A meal without a recipe, in the cook's own words. */
export type PlanNoteItem = { id: string; note: string; emoji?: string };

export type PlanItem = PlanRecipeItem | PlanNoteItem;

export type PlanDay = { date: string; items: PlanItem[] };

export const isRecipeItem = (item: PlanItem): item is PlanRecipeItem =>
  "recipeId" in item;

export const newItemId = (): string =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

export const fetchPlan = (start: string, end: string) =>
  fetchJson<{ days: PlanDay[] }>(
    `/api/meal-plans?start=${start}&end=${end}`,
  ).then(({ days }) => days);

export const PLAN_KEY = "plan";

export const planQueryOptions = (start: string, end: string) => ({
  queryKey: [PLAN_KEY, start, end] as const,
  queryFn: () => fetchPlan(start, end),
  staleTime: 60 * 1000,
});

/** The entry as stored, without the recipe details shown alongside it. */
const stored = (item: PlanItem) =>
  isRecipeItem(item)
    ? { id: item.id, recipeId: item.recipeId, scale: item.scale }
    : { id: item.id, note: item.note };

export const postPlanOp = (op: PlanOp<PlanItem>) =>
  fetchJson<{ days: PlanDay[] }>("/api/meal-plans", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      op.type === "add" ? { ...op, item: stored(op.item) } : op,
    ),
  });

/** What an entry is pictured by wherever the plan is shown. */
export const pictureOf = (item: PlanItem): PlannedRecipe | null | undefined =>
  isRecipeItem(item) ? item.recipe : { title: item.note, emoji: item.emoji };

/** What an entry is called wherever the plan is shown. */
export const titleOf = (item: PlanItem): string => {
  if (!isRecipeItem(item)) {
    return item.note;
  }
  return item.recipe
    ? item.recipe.title || "Untitled Recipe"
    : "Recipe unavailable";
};
