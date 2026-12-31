import { useQuery } from "@tanstack/react-query";

import { NO_GROCERIES } from "src/utils/groceryOps";
import { dueSoon, pantryRows, type PantryRow } from "./pantryRows";
import { recipePurchases } from "../Groceries/groceryList";
import { useGroceries } from "../Groceries/useGroceries";
import { isRecipeItem } from "../Plan/planApi";
import { addDays } from "../Plan/planDates";
import { usePlanRange } from "../Plan/usePlan";
import { useToday } from "../Plan/useToday";

import { recipeTextsQueryOptions } from "../../clientToServer/fetch/recipeTexts";

/** What in the pantry needs using soon and is in no meal planned by then. */
export const useDueSoon = (signedIn: boolean): PantryRow[] => {
  const now = useToday();
  const { data = NO_GROCERIES } = useGroceries(signedIn);
  const { data: days = [] } = usePlanRange(now, addDays(now, 2), signedIn);
  // Read only; warmApp downloads it.
  const { data: recipes = [] } = useQuery({
    ...recipeTextsQueryOptions,
    enabled: false,
  });

  const planned = days.map(({ date, items }) => ({
    date,
    foods: items.filter(isRecipeItem).flatMap(({ recipeId }) => {
      const text = recipes.find(({ _id }) => _id === recipeId)?.data;
      return text ? recipePurchases(text).map(({ key }) => key) : [];
    }),
  }));
  return dueSoon(pantryRows(data), now, planned);
};
