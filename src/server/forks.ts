import type { Db } from "mongodb";
import { ObjectId } from "mongodb";

import type { Credit } from "src/clientToServer/types/recipes.types";
import { namesOf } from "./names";
import { type RecipeDocument, recipesIn } from "./shelves";

import { createHash } from "node:crypto";

/** What a recipe says, however it is spaced, marked up or capitalised. */
export const wordingOf = (data?: string | null): string =>
  createHash("sha256")
    .update((data ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""))
    .digest("base64url");

/**
 * Whether the cook made a copy their own. Only then can it be shared, so that
 * Community doesn't fill with the same recipe under other names.
 */
export const isChangedCopy = async (
  db: Db,
  { copiedFrom, data }: Pick<RecipeDocument, "copiedFrom" | "data">,
): Promise<boolean> => {
  if (!copiedFrom) {
    return true;
  }
  let { wording } = copiedFrom;
  if (!wording) {
    // Added before this was kept.
    const original = await recipesIn(db).findOne(
      { _id: new ObjectId(copiedFrom.id) },
      { projection: { data: 1 } },
    );
    wording = original ? wordingOf(original.data) : undefined;
  }
  return wording !== undefined && wording !== wordingOf(data);
};

/** Whose recipe a shared one was made from, and whose that began as. */
export const creditsOf = async (
  db: Db,
  { copiedFrom }: Pick<RecipeDocument, "copiedFrom">,
): Promise<{ basedOn?: Credit; original?: Credit }> => {
  if (!copiedFrom) {
    return {};
  }
  const { id, name, root } = copiedFrom;
  const ids = root ? [id, root] : [id];
  const sources = await recipesIn(db)
    .find(
      {
        _id: { $in: ids.map((_id) => new ObjectId(_id)) },
        isPublic: true,
        hidden: { $ne: true },
      },
      { projection: { owner: 1 } },
    )
    .toArray();
  const names = await namesOf(
    db,
    sources.map(({ owner }) => owner),
  );
  const creditFor = (recipeId?: string): Credit | undefined => {
    const source = sources.find(({ _id }) => _id.toString() === recipeId);
    const cook = source && names.get(source.owner);
    return cook ? { id: recipeId, name: cook } : undefined;
  };
  return {
    // No longer shared: still theirs, but there is nothing to open.
    basedOn: creditFor(id) ?? (name ? { name } : undefined),
    original: creditFor(root),
  };
};
