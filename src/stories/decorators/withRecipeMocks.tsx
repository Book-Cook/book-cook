import { withApiMocks } from "../mockApi";

import {
  chocolateChipCookies,
  thaiGreenCurry,
  caesarSalad,
  beefBolognese,
  avocadoToast,
  lemonGarlicSalmon,
} from "../../mocks/data/recipes";

// Base recipe collection
export const baseRecipes = [
  chocolateChipCookies,
  thaiGreenCurry,
  caesarSalad,
  beefBolognese,
  avocadoToast,
  lemonGarlicSalmon,
];

// Generate extended recipe sets
export const generateManyRecipes = (baseSet = baseRecipes) => [
  ...baseSet,
  {
    ...chocolateChipCookies,
    _id: "recipe_007",
    title: "Double Chocolate Cookies",
  },
  { ...thaiGreenCurry, _id: "recipe_008", title: "Red Thai Curry" },
  { ...caesarSalad, _id: "recipe_009", title: "Greek Salad" },
  { ...beefBolognese, _id: "recipe_010", title: "Spaghetti Carbonara" },
  { ...avocadoToast, _id: "recipe_011", title: "Avocado Smoothie Bowl" },
];

// Recipe mock variants
export const recipeVariants = {
  default: () =>
    withApiMocks({
      "/api/recipes": {
        response: {
          recipes: baseRecipes,
          totalCount: baseRecipes.length,
          hasMore: false,
        },
      },
    }),

  many: () =>
    withApiMocks({
      "/api/recipes": {
        response: {
          recipes: generateManyRecipes(),
          totalCount: generateManyRecipes().length,
          hasMore: false,
        },
      },
    }),

  empty: () =>
    withApiMocks({
      "/api/recipes": {
        response: {
          recipes: [],
          totalCount: 0,
          hasMore: false,
        },
      },
    }),

  loading: () =>
    withApiMocks({
      "/api/recipes": {
        response: {
          recipes: baseRecipes,
          totalCount: baseRecipes.length,
          hasMore: false,
        },
        delay: 999999,
      },
    }),

  error: () =>
    withApiMocks({
      "/api/recipes": {
        response: { error: "Server error" },
        status: 500,
      },
    }),

  custom: (recipes: unknown[]) =>
    withApiMocks({
      "/api/recipes": {
        response: {
          recipes,
          totalCount: recipes.length,
          hasMore: false,
        },
      },
    }),
} as const;
