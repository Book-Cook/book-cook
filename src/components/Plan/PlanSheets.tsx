import { useEffect, useRef, useState } from "react";
import {
  ArrowSquareOutIcon,
  CookingPotIcon,
  MagnifyingGlassIcon,
  NoteIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";

import styles from "./Plan.module.css";
import {
  isRecipeItem,
  newItemId,
  type PlanItem,
  type PlannedRecipe,
} from "./planApi";
import { addDays, formatDay, today, weekOf, weekStartOf } from "./planDates";
import { PlanThumb } from "./PlanThumb";
import { usePlanChange } from "./usePlan";
import { Button } from "../Button";
import { ScaleControl } from "../ScaleControl/ScaleControl";
import { SearchBox } from "../SearchBox";
import { Sheet } from "../Sheet/Sheet";

import { fetchRecipesPaginated } from "../../clientToServer/fetch/fetchAllRecipes";
import { recipeTextsQueryOptions } from "../../clientToServer/fetch/recipeTexts";

const PICKER_LIMIT = 40;

const QUICK_NOTES = ["Leftovers", "Eating out"];

const weekLabel = (start: string) => {
  const current = weekStartOf(today());
  if (start === current) {
    return "This week";
  }
  if (start === addDays(current, 7)) {
    return "Next week";
  }
  return `Week of ${formatDay(start, { month: "short", day: "numeric" })}`;
};

/** Two weeks of days to choose from, starting with the anchor's week. */
export const DayPicker = ({
  anchor,
  selected,
  earliest,
  onPick,
}: {
  anchor: string;
  selected?: string;
  /** Days before this can't be picked. */
  earliest?: string;
  onPick: (date: string) => void;
}) => {
  const now = today();
  return (
    <div className={styles.dayPicker}>
      {[anchor, addDays(anchor, 7)].map((start) => (
        <div key={start} className={styles.dayPickerWeek}>
          <span className={styles.label}>{weekLabel(start)}</span>
          <div className={styles.dayPickerDays}>
            {weekOf(start).map((date) => (
              <button
                key={date}
                type="button"
                className={styles.dayChip}
                aria-pressed={date === selected}
                aria-label={formatDay(date, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
                data-today={date === now || undefined}
                disabled={earliest !== undefined && date < earliest}
                onClick={() => onPick(date)}
              >
                <span className={styles.dayChipName}>
                  {formatDay(date, { weekday: "narrow" })}
                </span>
                <span className={styles.dayChipDate}>
                  {formatDay(date, { day: "numeric" })}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

const useDebounced = <T,>(value: T, delay: number) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
};

/** Picks a recipe, or writes a note, for one day. */
export const AddToDaySheet = ({
  date,
  onClose,
}: {
  date: string;
  onClose: () => void;
}) => {
  const change = usePlanChange();
  const [search, setSearch] = useState("");
  const query = useDebounced(search.trim(), 200);
  const searchRef = useRef<HTMLInputElement>(null);
  // Typing is the quick way in with a keyboard; on a phone the keyboard
  // would cover the list, which is usually what's wanted.
  const [finePointer] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(pointer: fine)").matches,
  );
  const { data: owned } = useQuery({
    ...recipeTextsQueryOptions,
    enabled: false,
  });
  const { data, isPending, isPlaceholderData } = useQuery({
    queryKey: ["plan-picker", query],
    queryFn: () =>
      fetchRecipesPaginated({
        searchBoxValue: query,
        orderBy: "dateNewest",
        limit: PICKER_LIMIT,
      }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
  const note = search.trim();
  const answered = data && !isPlaceholderData && query === note;
  // The recipes on the device answer at once, with the server's own title
  // match, until its reply arrives.
  const onDevice = owned
    ?.filter(({ title }) => title?.toLowerCase().includes(note.toLowerCase()))
    .slice(0, PICKER_LIMIT);
  const recipes = answered ? data.recipes : (onDevice ?? data?.recipes ?? []);

  const add = (item: PlanItem) => {
    change({ type: "add", date, item });
    onClose();
  };
  const addNote = (text: string) => add({ id: newItemId(), note: text });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={formatDay(date, {
        weekday: "long",
        month: "short",
        day: "numeric",
      })}
      initialFocus={finePointer ? searchRef : undefined}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (recipes.length > 0 && (answered || onDevice)) {
            const [first] = recipes;
            add({
              id: newItemId(),
              recipeId: first._id,
              scale: 1,
              recipe: summaryOf(first),
            });
          } else if (note) {
            addNote(note);
          }
        }}
      >
        <SearchBox
          ref={searchRef}
          placeholder="Search recipes or write a note"
          aria-label="Search recipes or write a note"
          value={search}
          onChange={(_event, value) => setSearch(value)}
          contentBefore={<MagnifyingGlassIcon size={16} />}
          enterKeyHint="done"
        />
      </form>
      <div className={styles.pickList}>
        {note ? (
          <button
            type="button"
            className={styles.pickRow}
            onClick={() => addNote(note)}
          >
            <PlanThumb note />
            <span className={styles.pickTitle}>
              Add note <q>{note}</q>
            </span>
          </button>
        ) : (
          <div className={styles.quickNotes}>
            {QUICK_NOTES.map((text) => (
              <button
                key={text}
                type="button"
                className={styles.quickNote}
                onClick={() => addNote(text)}
              >
                {text}
              </button>
            ))}
          </div>
        )}
        {recipes.map((recipe) => (
          <button
            key={recipe._id}
            type="button"
            className={styles.pickRow}
            onClick={() =>
              add({
                id: newItemId(),
                recipeId: recipe._id,
                scale: 1,
                recipe: summaryOf(recipe),
              })
            }
          >
            <PlanThumb recipe={recipe} />
            <span className={styles.pickTitle}>
              {recipe.title || "Untitled Recipe"}
            </span>
          </button>
        ))}
        {!isPending && recipes.length === 0 && note && (
          <p className={styles.pickEmpty}>No recipes match.</p>
        )}
      </div>
    </Sheet>
  );
};

const summaryOf = (recipe: PlannedRecipe): PlannedRecipe => ({
  title: recipe.title,
  emoji: recipe.emoji,
  imageURL: recipe.imageURL,
});

/** Everything that can be done to one planned entry. */
export const EntrySheet = ({
  item,
  date,
  anchor,
  onClose,
}: {
  item: PlanItem;
  date: string;
  /** The week being viewed; moves are offered from here. */
  anchor: string;
  onClose: () => void;
}) => {
  const change = usePlanChange();
  const router = useRouter();
  const [note, setNote] = useState(isRecipeItem(item) ? "" : item.note);
  const recipe = isRecipeItem(item) ? item : null;

  const saveNote = () => {
    const text = note.trim();
    if (!recipe && text && text !== (item as { note: string }).note) {
      change({ type: "update", date, id: item.id, note: text });
    }
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) {
          saveNote();
          onClose();
        }
      }}
      title={recipe ? (recipe.recipe?.title ?? "Recipe unavailable") : "Note"}
    >
      {recipe ? (
        <>
          {recipe.recipe && (
            <div className={styles.sheetActions}>
              <Button
                onClick={() =>
                  void router.push(
                    `/recipes/${recipe.recipeId}?cook=${recipe.scale}`,
                  )
                }
                startIcon={<CookingPotIcon size={18} />}
                className={styles.sheetAction}
              >
                Start cooking
              </Button>
              <Button
                onClick={() => void router.push(`/recipes/${recipe.recipeId}`)}
                variant="secondary"
                startIcon={<ArrowSquareOutIcon size={18} />}
                className={styles.sheetAction}
              >
                Open recipe
              </Button>
            </div>
          )}
          <div className={styles.field}>
            <span className={styles.label}>Size</span>
            <ScaleControl
              scale={recipe.scale}
              onChange={(scale) =>
                change({ type: "update", date, id: item.id, scale })
              }
            />
          </div>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            saveNote();
            onClose();
          }}
        >
          <SearchBox
            aria-label="Note"
            value={note}
            maxLength={120}
            allowClear={false}
            onChange={(_event, value) => setNote(value)}
            onBlur={saveNote}
            contentBefore={<NoteIcon size={16} />}
            enterKeyHint="done"
          />
        </form>
      )}
      <div className={styles.field}>
        <span className={styles.label}>Move to</span>
        <DayPicker
          anchor={anchor}
          selected={date}
          onPick={(to) => {
            saveNote();
            change({ type: "move", from: date, to, id: item.id });
            onClose();
          }}
        />
      </div>
      <Button
        variant="ghost"
        startIcon={<TrashIcon size={18} />}
        className={styles.remove}
        onClick={() => {
          change({ type: "remove", date, id: item.id });
          onClose();
        }}
      >
        Remove from plan
      </Button>
    </Sheet>
  );
};
