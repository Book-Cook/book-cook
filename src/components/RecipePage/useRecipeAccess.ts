import { useQueryClient } from "@tanstack/react-query";

import { COMMUNITY_KEY } from "src/clientToServer/fetch/community";
import { fetchJson } from "src/utils/fetchJson";
import type { Recipe } from "../RecipeView";

type Access = { isPublic: boolean } | { hasLink: boolean };

/** Changes who can see a recipe: everyone, those with its link, or nobody. */
export const useRecipeAccess = (): ((
  id: string,
  access: Access,
) => Promise<void>) => {
  const queryClient = useQueryClient();
  return async (id, access) => {
    await fetchJson(`/api/recipes/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(access),
    });
    const isUnpublished = "isPublic" in access && !access.isPublic;
    queryClient.setQueryData<Recipe>(
      ["recipe", id],
      (old) =>
        old && { ...old, ...access, ...(isUnpublished && { hasLink: false }) },
    );
    if ("isPublic" in access) {
      for (const queryKey of [[COMMUNITY_KEY], ["recipes"], ["recipeTexts"]]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    }
  };
};
