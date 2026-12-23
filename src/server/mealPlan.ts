import { z } from "zod";

/** The sizes a planned recipe can be cooked at, matching Cook mode. */
export const PLAN_SCALES = [0.5, 1, 2, 3] as const;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const time = Date.parse(`${value}T00:00:00Z`);
    // Rolls over impossible days such as Feb 31, so compare the round trip.
    return (
      !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
    );
  });

const objectId = z.string().regex(/^[a-f\d]{24}$/i);

const scale = z
  .number()
  .refine((value) => (PLAN_SCALES as readonly number[]).includes(value));

const planItem = z.union([
  z
    .object({
      id: z.string().min(1).max(40),
      recipeId: objectId,
      scale,
    })
    .strict(),
  z
    .object({
      id: z.string().min(1).max(40),
      note: z.string().trim().min(1).max(120),
    })
    .strict(),
]);

/** Most entries a day holds. */
export const MAX_DAY_ITEMS = 30;

export const planOpSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("add"), date: isoDate, item: planItem }).strict(),
  z
    .object({ type: z.literal("remove"), date: isoDate, id: z.string() })
    .strict(),
  z
    .object({
      type: z.literal("update"),
      date: isoDate,
      id: z.string(),
      scale: scale.optional(),
      note: z.string().trim().min(1).max(120).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("move"),
      from: isoDate,
      to: isoDate,
      id: z.string(),
      index: z.number().int().min(0).optional(),
    })
    .strict(),
]);

export type PlanItem = z.infer<typeof planItem>;

export const planRangeSchema = z
  .object({ start: isoDate, end: isoDate })
  .refine(
    ({ start, end }) => {
      const days = (Date.parse(end) - Date.parse(start)) / 86_400_000;
      return days >= 0 && days <= 42;
    },
    { message: "A range runs forwards and covers at most six weeks" },
  );

type LegacyMeal = { recipeId?: unknown; servings?: unknown };
type LegacySlot = { time?: unknown; meals?: unknown };

const LEGACY_ORDER = ["breakfast", "lunch", "dinner", "snack"];
const LEGACY_TIMES: Record<string, string> = {
  breakfast: "08:00",
  lunch: "12:00",
  dinner: "18:00",
  snack: "15:00",
};

/**
 * A stored day's entries. Days saved by the old hourly planner keep their
 * recipes in `meals` (time slots or breakfast/lunch/dinner); those read as a
 * list in time order until the day is next saved. Their ids name the day, as
 * moving an entry replaces one with the same id.
 */
export const planItemsOf = (doc: Record<string, unknown>): PlanItem[] => {
  if (Array.isArray(doc.items)) {
    return doc.items.filter(
      (item): item is PlanItem => planItem.safeParse(item).success,
    );
  }
  const meals = (doc.meals ?? {}) as Record<string, unknown>;
  const timed: { time: string; recipeId: string }[] = [];
  const add = (time: unknown, meal: unknown) => {
    const recipeId = (meal as LegacyMeal | null)?.recipeId;
    if (typeof recipeId === "string" && objectId.safeParse(recipeId).success) {
      timed.push({ time: typeof time === "string" ? time : "", recipeId });
    }
  };
  if (Array.isArray(meals.timeSlots)) {
    for (const slot of meals.timeSlots as LegacySlot[]) {
      if (Array.isArray(slot?.meals)) {
        slot.meals.forEach((meal) => add(slot.time, meal));
      }
    }
  }
  for (const type of LEGACY_ORDER) {
    add(LEGACY_TIMES[type], meals[type]);
  }
  return timed
    .sort((a, b) => a.time.localeCompare(b.time))
    .map(({ recipeId }, index) => ({
      id: `legacy-${String(doc.date)}-${index}`,
      recipeId,
      scale: 1,
    }));
};
