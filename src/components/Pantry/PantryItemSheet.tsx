import { type Place, PLACES } from "src/recipeReader";
import styles from "./PantryItemSheet.module.css";
import { isIsoDate } from "../Plan/planDates";
import { Segmented } from "../Segmented/Segmented";
import { Sheet } from "../Sheet/Sheet";

const OPTIONS = PLACES.map((value) => ({ value, label: value }));

/** Typing a year passes through "0002" on its way to 2026. */
const EARLIEST = "2000-01-01";
const LATEST = "2099-12-31";

type PantryItemSheetProps = {
  name: string;
  bought: string;
  /** From the pack, or an estimate. */
  useBy?: string;
  today: string;
  place: Place;
  onUseBy: (date?: string) => void;
  onBought: (date: string) => void;
  onPlace: (place: Place) => void;
  onClose: () => void;
};

export const PantryItemSheet = ({
  name,
  bought,
  useBy,
  today,
  place,
  onBought,
  onUseBy,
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
      <label className={styles.field}>
        <span>Use by</span>
        <input
          // Shows a new estimate, without losing focus while being changed.
          key={`${bought}/${place}`}
          type="date"
          className={styles.date}
          defaultValue={useBy}
          min={EARLIEST}
          max={LATEST}
          onChange={({ target: { value } }) => {
            if (value === "") {
              onUseBy(undefined);
            } else if (
              isIsoDate(value) &&
              value >= EARLIEST &&
              value <= LATEST
            ) {
              onUseBy(value);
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
