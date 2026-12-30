import { type Place, PLACES } from "src/recipeReader";
import styles from "./PantryItemSheet.module.css";
import { isIsoDate } from "../Plan/planDates";
import { Segmented } from "../Segmented/Segmented";
import { Sheet } from "../Sheet/Sheet";

const OPTIONS = PLACES.map((value) => ({ value, label: value }));

/** Typing a year passes through "0002" on its way to 2026. */
const EARLIEST = "2000-01-01";

type PantryItemSheetProps = {
  name: string;
  bought: string;
  today: string;
  place: Place;
  onBought: (date: string) => void;
  onPlace: (place: Place) => void;
  onClose: () => void;
};

export const PantryItemSheet = ({
  name,
  bought,
  today,
  place,
  onBought,
  onPlace,
  onClose,
}: PantryItemSheetProps) => (
  <Sheet open onOpenChange={(open) => !open && onClose()} title={name}>
    <div className={styles.fields}>
      <label className={styles.field}>
        <span>Added</span>
        <input
          type="date"
          className={styles.date}
          defaultValue={bought}
          min={EARLIEST}
          max={today}
          onChange={({ target: { value } }) => {
            if (isIsoDate(value) && value >= EARLIEST && value <= today) {
              onBought(value);
            }
          }}
        />
      </label>
      <div className={styles.field}>
        <span>Kept in</span>
        <Segmented
          label="Kept in"
          options={OPTIONS}
          value={place}
          onChange={onPlace}
        />
      </div>
    </div>
  </Sheet>
);
