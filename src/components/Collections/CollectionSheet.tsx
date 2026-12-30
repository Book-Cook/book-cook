import { useRef, useState } from "react";
import { CheckIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";

import { useChangeCollection } from "src/clientToServer/fetch/collections";
import { recipeTextsQueryOptions } from "src/clientToServer/fetch/recipeTexts";
import type { Recipe } from "src/clientToServer/types";
import {
  collectionName,
  collectionTitle,
  MAX_COLLECTION_NAME,
} from "src/utils/collections";
import styles from "./CollectionSheet.module.css";
import { Button } from "../Button";
import { Input } from "../Input";
import { PlanThumb } from "../Plan/PlanThumb";
import { SearchBox } from "../SearchBox";
import { Sheet } from "../Sheet/Sheet";

/** Names a collection and picks what is in it. */
export const CollectionSheet = ({
  name: opened,
  startWith,
  onClose,
  onSaved,
}: {
  /** The collection to change; absent for a new one. */
  name?: string;
  /** The id of a recipe already picked for a new one. */
  startWith?: string;
  onClose: () => void;
  /** With its name from now on, or nothing when it is empty and so gone. */
  onSaved: (name?: string) => void;
}) => {
  const owner = useSession().data?.user?.id;
  const change = useChangeCollection();
  const { data, isPending } = useQuery({
    ...recipeTextsQueryOptions,
    staleTime: Infinity,
  });
  const [text, setText] = useState(opened ? collectionTitle(opened) : "");
  const [search, setSearch] = useState("");
  const [toggled, setToggled] = useState<ReadonlySet<string>>(
    () => new Set(startWith ? [startWith] : []),
  );
  const [isAskingToDelete, setIsAskingToDelete] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  const isIn = ({ tags }: Recipe): boolean =>
    opened !== undefined && Boolean(tags?.includes(opened));
  const isPicked = (recipe: Recipe): boolean =>
    isIn(recipe) !== toggled.has(recipe._id);
  // Only a recipe's owner decides where it goes.
  const own = (data ?? []).filter((recipe) => recipe.owner === owner);
  const picked = own.filter(isPicked);
  const query = search.trim().toLowerCase();
  // Those in it come first, and stay there while picking.
  const shown = own
    .filter(({ title }) => (title ?? "").toLowerCase().includes(query))
    .sort((a, b) => Number(isIn(b)) - Number(isIn(a)));
  // A name left alone stays exactly as it was stored.
  const name =
    opened && text === collectionTitle(opened) ? opened : collectionName(text);
  const canSave = Boolean(owner && name && (opened ?? picked.length > 0));

  const toggle = (id: string): void =>
    setToggled((old) => {
      const next = new Set(old);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });

  const save = (kept: Recipe[], as: string): void => {
    if (!owner) {
      return;
    }
    const ids = kept.map(({ _id }) => _id);
    void change(owner, {
      name: as,
      from: opened,
      add: ids,
      remove: own
        .filter((recipe) => isIn(recipe) && !ids.includes(recipe._id))
        .map(({ _id }) => _id),
    });
    const isShared = data?.some(
      (recipe) => recipe.owner !== owner && recipe.tags?.includes(as),
    );
    onSaved(ids.length > 0 || isShared ? as : undefined);
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={opened ? "Edit collection" : "New collection"}
      initialFocus={opened ? undefined : nameRef}
      search={
        <div className={styles.form}>
          <Input
            ref={nameRef}
            size="lg"
            fullWidth
            aria-label="Name"
            placeholder="Name"
            autoComplete="off"
            enterKeyHint="done"
            maxLength={MAX_COLLECTION_NAME}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.currentTarget.blur();
              }
            }}
          />
          <SearchBox
            placeholder="Search your recipes"
            aria-label="Search your recipes"
            value={search}
            onChange={(_event, value) => setSearch(value)}
            contentBefore={<MagnifyingGlassIcon size={16} />}
            enterKeyHint="done"
          />
        </div>
      }
    >
      <div className={styles.list}>
        {shown.map((recipe) => (
          <button
            key={recipe._id}
            type="button"
            role="checkbox"
            aria-checked={isPicked(recipe)}
            className={styles.option}
            onClick={() => toggle(recipe._id)}
          >
            <PlanThumb recipe={recipe} />
            <span className={styles.title}>
              {recipe.title || "Untitled Recipe"}
            </span>
            <span className={styles.check} aria-hidden="true">
              {isPicked(recipe) && <CheckIcon size={14} weight="bold" />}
            </span>
          </button>
        ))}
        {!isPending && shown.length === 0 && (
          <p className={styles.empty}>No recipes match.</p>
        )}
      </div>
      <div className={styles.actions}>
        {opened && (
          <Button
            variant="ghost"
            onClick={() =>
              isAskingToDelete ? save([], opened) : setIsAskingToDelete(true)
            }
            onBlur={() => setIsAskingToDelete(false)}
          >
            {isAskingToDelete ? "Delete? Recipes stay" : "Delete collection"}
          </Button>
        )}
        <Button disabled={!canSave} onClick={() => save(picked, name)}>
          Save
        </Button>
      </div>
    </Sheet>
  );
};
