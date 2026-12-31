import { useEffect, useState } from "react";

import type { Recipe } from "src/clientToServer/types";
import { recipePurchases } from "../Groceries/groceryList";

import { whenIdle } from "../../hooks/useIdleImport";

const SLICE_MS = 8;

/**
 * The recipes that use any of these foods, those that use the most first.
 * Undefined until every recipe is read, which takes a few milliseconds each
 * and so is done bit by bit while nothing else is happening.
 */
export const useRecipesUsing = (
  recipes: Recipe[],
  foods: string[],
): Recipe[] | undefined => {
  const wanted = foods.join("\n");
  const [found, setFound] = useState<{
    recipes: Recipe[];
    wanted: string;
    using: Recipe[];
  }>();

  useEffect(() => {
    if (!wanted) {
      return;
    }
    const keys = new Set(wanted.split("\n"));
    const matches: { recipe: Recipe; uses: number }[] = [];
    let index = 0;
    let cancel = (): void => undefined;
    const readSome = (): void => {
      const end = performance.now() + SLICE_MS;
      while (index < recipes.length && performance.now() < end) {
        const recipe = recipes[index++];
        const uses = new Set(
          recipePurchases(recipe.data ?? "")
            .map(({ key }) => key)
            .filter((key) => keys.has(key)),
        ).size;
        if (uses > 0) {
          matches.push({ recipe, uses });
        }
      }
      if (index < recipes.length) {
        cancel = whenIdle(readSome);
        return;
      }
      matches.sort((a, b) => b.uses - a.uses);
      setFound({
        recipes,
        wanted,
        using: matches.map(({ recipe }) => recipe),
      });
    };
    readSome();
    return () => cancel();
  }, [recipes, wanted]);

  if (!wanted) {
    return [];
  }
  return found?.recipes === recipes && found.wanted === wanted
    ? found.using
    : undefined;
};
