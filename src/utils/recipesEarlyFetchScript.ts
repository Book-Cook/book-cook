import { EARLY_FETCH_GLOBAL } from "./earlyFetch";
import { SIGNED_IN_HINT_KEY } from "./signedInHint";
import { buildRecipesUrl } from "../clientToServer/fetch/fetchAllRecipes";
import { buildRecipeUrl } from "../clientToServer/fetch/fetchRecipe";
import {
  RECIPE_CARD_MIN_WIDTH,
  RECIPE_GRID_GAP,
  RECIPE_GRID_PADDING_INLINE,
  RECIPE_LIST_ATTRIBUTE,
  TARGET_RECIPES_PER_PAGE,
} from "../components/VirtualizedRecipeList/gridLayout";
import { DEFAULT_RECIPE_SORT } from "../context/RecipeSortProvider/RecipeSortProvider";

const firstPageUrlPrefix = buildRecipesUrl({
  searchBoxValue: "",
  orderBy: DEFAULT_RECIPE_SORT,
  offset: 0,
  limit: 0,
}).replace(/0$/, "");

/**
 * Placed after the server-rendered markup so it can measure the real list
 * container, then requests exactly the first page `recipes.tsx` will ask for
 * (same URL, same page-size formula as `useRecipeGridPageSize`). Inline
 * scripts wait for stylesheets, so the measured width is the laid-out one.
 *
 * On a recipe page it requests that recipe instead. Signed-out visitors are
 * skipped on both pages: `SessionSync` clears the query cache for them, which
 * would throw the early response away and fetch it twice.
 */
export const recipesEarlyFetchScript = `
(function(){
  try {
    if (!localStorage.getItem(${JSON.stringify(SIGNED_IN_HINT_KEY)})) return;
    var recipe = /^\\/recipes\\/([0-9a-f]{24})$/i.exec(location.pathname);
    if (recipe) {
      var recipeUrl = ${JSON.stringify(buildRecipeUrl(""))} + recipe[1];
      var early = {};
      early[recipeUrl] = fetch(recipeUrl);
      early[recipeUrl].catch(function(){});
      window.${EARLY_FETCH_GLOBAL} = { startedAt: performance.now(), responses: early, recipeId: recipe[1] };
      return;
    }
    if (location.pathname !== '/recipes') return;
    var list = document.querySelector('[${RECIPE_LIST_ATTRIBUTE}]');
    if (!list) return;
    var width = list.getBoundingClientRect().width - ${RECIPE_GRID_PADDING_INLINE * 2};
    var columns = Math.max(1, Math.floor((width + ${RECIPE_GRID_GAP}) / (${RECIPE_CARD_MIN_WIDTH} + ${RECIPE_GRID_GAP})));
    var pageSize = Math.ceil(${TARGET_RECIPES_PER_PAGE} / columns) * columns;
    var responses = {};
    [${JSON.stringify(firstPageUrlPrefix)} + pageSize, '/api/recipes/tags'].forEach(function(url){
      var response = fetch(url);
      response.catch(function(){});
      responses[url] = response;
    });
    window.${EARLY_FETCH_GLOBAL} = { startedAt: performance.now(), responses: responses, recipesPageSize: pageSize };
  } catch (e) {}
})();
`.trim();
