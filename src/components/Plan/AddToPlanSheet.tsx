import { useState } from "react";
import { toast } from "sonner";

import styles from "./Plan.module.css";
import { newItemId, type PlannedRecipe } from "./planApi";
import { formatDay, today, weekStartOf } from "./planDates";
import { DayPicker } from "./PlanSheets";
import { usePlanChange } from "./usePlan";
import { ScaleControl } from "../ScaleControl/ScaleControl";
import { Sheet } from "../Sheet/Sheet";

/** Puts a recipe on a day of the plan, from the recipe itself. */
export const AddToPlanSheet = ({
  recipeId,
  recipe,
  onClose,
}: {
  recipeId: string;
  recipe: PlannedRecipe;
  onClose: () => void;
}) => {
  const change = usePlanChange();
  const [scale, setScale] = useState(1);
  const now = today();

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title="Add to plan">
      <div className={styles.field}>
        <span className={styles.label}>Size</span>
        <ScaleControl scale={scale} onChange={setScale} />
      </div>
      <DayPicker
        anchor={weekStartOf(now)}
        earliest={now}
        onPick={(date) => {
          change({
            type: "add",
            date,
            item: { id: newItemId(), recipeId, scale, recipe },
          });
          toast.success(
            `Added to ${date === now ? "today" : formatDay(date, { weekday: "short", month: "short", day: "numeric" })}`,
          );
          onClose();
        }}
      />
    </Sheet>
  );
};
