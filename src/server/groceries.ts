import { z } from "zod";

import { isIsoDate } from "src/components/Plan/planDates";
import { PLACES } from "src/recipeReader";
import { type GroceryOp, MAX_ITEM_LENGTH, MAX_OPS } from "src/utils/groceryOps";

const id = z.string().min(1).max(60);
const food = z.string().min(1).max(MAX_ITEM_LENGTH);

const opSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("tick"),
    items: z
      .array(z.object({ entry: id, food, scale: z.number().positive().max(9) }))
      .max(300),
  }),
  z.object({
    type: z.literal("untick"),
    items: z.array(z.object({ entry: id, food })).max(300),
  }),
  z.object({
    type: z.literal("add"),
    id,
    text: z.string().trim().min(1).max(MAX_ITEM_LENGTH),
  }),
  z.object({ type: z.literal("remove"), id }),
  z.object({
    type: z.literal("stock"),
    items: z
      .array(
        z.object({
          food,
          name: food,
          from: id.optional(),
          at: z.number().int().positive().optional(),
          useBy: z.string().refine(isIsoDate).optional(),
        }),
      )
      .max(50),
  }),
  z.object({ type: z.literal("place"), food, place: z.enum(PLACES) }),
  z.object({ type: z.literal("use"), foods: z.array(food).max(50) }),
]);

const bodySchema = z.object({ ops: z.array(z.unknown()).max(MAX_OPS) });

/**
 * The changes in a request. One that makes no sense is left out, so it can't
 * hold up the others waiting on that device.
 */
export const groceryOpsOf = (body: unknown): GroceryOp[] | undefined =>
  bodySchema.safeParse(body).data?.ops.flatMap((op) => {
    const parsed = opSchema.safeParse(op);
    return parsed.success ? [parsed.data] : [];
  });
