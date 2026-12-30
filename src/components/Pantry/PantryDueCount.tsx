import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { NO_GROCERIES } from "src/utils/groceryOps";
import styles from "./PantryDue.module.css";
import { dueSoon, pantryRows } from "./pantryRows";
import { recipePurchases } from "../Groceries/groceryList";
import { useGroceries } from "../Groceries/useGroceries";
import { isRecipeItem } from "../Plan/planApi";
import { addDays } from "../Plan/planDates";
import { usePlanRange } from "../Plan/usePlan";
import { useToday } from "../Plan/useToday";

import { recipeTextsQueryOptions } from "../../clientToServer/fetch/recipeTexts";

/** How much in the pantry needs using soon; nothing when nothing does. */
const PantryDueCount = ({ asDot = false }: { asDot?: boolean }) => {
  const signedIn = useSession().status === "authenticated";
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
  const count = dueSoon(pantryRows(data), now, planned).length;
  if (!signedIn || count === 0) {
    return null;
  }
  return asDot ? (
    <span className={styles.dot} />
  ) : (
    <span title="To use up soon">
      {count}
      <span className={styles.hidden}> to use up soon</span>
    </span>
  );
};

export default PantryDueCount;
