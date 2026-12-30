import { useState } from "react";
import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { useChangeCollection } from "src/clientToServer/fetch/collections";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import type { Recipe } from "src/clientToServer/types";
import styles from "./picker.module.css";
import { PickerRow } from "./PickerRow";
import { Button } from "../Button";
import { PlanThumb } from "../Plan/PlanThumb";
import { SearchBox } from "../SearchBox";
import { Sheet } from "../Sheet/Sheet";

/** Ticks the recipes a collection holds. */
export const AddRecipesSheet = ({
  name,
  onClose,
}: {
  name: string;
  onClose: () => void;
}) => {
  const owner = useSession().data?.user?.id;
  const change = useChangeCollection();
  const { data, isPending } = useQuery({
    ...recipeTextsQueryOptions,
    staleTime: Infinity,
  });
  const [search, setSearch] = useState("");
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());

  const isIn = ({ tags }: Recipe): boolean => Boolean(tags?.includes(name));
  // Only a recipe's owner decides where it goes.
  const own = (data ?? []).filter((recipe) => recipe.owner === owner);
  const query = search.trim().toLowerCase();
  const shown = own.filter(({ title }) =>
    (title ?? "").toLowerCase().includes(query),
  );
  // Grouped by where they were on opening, so nothing moves while ticking.
  const groups = [
    {
      label: "Not in a collection",
      recipes: shown.filter(({ tags }) => !tags?.length),
    },
    {
      label: "In other collections",
      recipes: shown.filter((recipe) => recipe.tags?.length && !isIn(recipe)),
    },
    { label: "Already here", recipes: shown.filter(isIn) },
  ].filter(({ recipes }) => recipes.length > 0);

  const toggle = (id: string): void =>
    setToggled((old) => {
      const next = new Set(old);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });

  const close = (): void => {
    onClose();
    const changed = own.filter(({ _id }) => toggled.has(_id));
    if (owner && changed.length > 0) {
      const idsOf = (recipes: Recipe[]) => recipes.map(({ _id }) => _id);
      void change(owner, {
        name,
        add: idsOf(changed.filter((recipe) => !isIn(recipe))),
        remove: idsOf(changed.filter(isIn)),
      });
    }
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && close()}
      title="Add recipes"
      search={
        <SearchBox
          placeholder="Search your recipes"
          aria-label="Search your recipes"
          value={search}
          onChange={(_event, value) => setSearch(value)}
          contentBefore={<MagnifyingGlassIcon size={16} />}
          enterKeyHint="done"
        />
      }
    >
      <div className={styles.groups}>
        {groups.map(({ label, recipes }) => (
          <section key={label} className={styles.list}>
            <h3 className={styles.heading}>{label}</h3>
            {recipes.map((recipe) => (
              <PickerRow
                key={recipe._id}
                label={recipe.title || "Untitled Recipe"}
                thumb={<PlanThumb recipe={recipe} />}
                isPicked={isIn(recipe) !== toggled.has(recipe._id)}
                onToggle={() => toggle(recipe._id)}
              />
            ))}
          </section>
        ))}
        {!isPending && groups.length === 0 && (
          <p className={styles.empty}>
            {query ? "No recipes match." : "You have no recipes yet."}
          </p>
        )}
      </div>
      <div className={styles.actions}>
        <Button onClick={close}>Done</Button>
      </div>
    </Sheet>
  );
};
