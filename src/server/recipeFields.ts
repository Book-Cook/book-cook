import { z } from "zod";

import { MAX_EMOJI_LENGTH } from "src/utils/recipeEmoji";

/** What a cook writes in a recipe, and how much of it is kept. */
export const recipeFields = z.object({
  title: z.string().max(500).optional(),
  data: z.string().max(200_000).optional(),
  tags: z.array(z.string().max(200)).max(50).optional(),
  emoji: z.string().max(MAX_EMOJI_LENGTH).optional(),
});
