import { fetchJson } from "src/utils";
import type { Recipe } from "../types";

export const buildRecipeUrl = (id: string): string =>
  `/api/recipes/${encodeURIComponent(id)}`;

export const fetchRecipe = async (id: string): Promise<Recipe> =>
  fetchJson(buildRecipeUrl(id));
