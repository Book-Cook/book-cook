import { EARLY_FETCH_GLOBAL, SESSION_URL } from "./earlyFetch";
import { earlySlotScript } from "./earlySlot";
import { SIGNED_IN_HINT_KEY } from "./signedInHint";
import { buildRecipesUrl } from "../clientToServer/fetch/fetchAllRecipes";
import { buildRecipeUrl } from "../clientToServer/fetch/fetchRecipe";
import { planEarlyPaintScript } from "../components/Plan/planEarlyPaint";
import { recipeEarlyPaintScript } from "../components/RecipePage/recipeEarlyPaint";
import {
  RECIPE_CARD_MIN_WIDTH,
  RECIPE_GRID_GAP,
  RECIPE_GRID_PADDING_INLINE,
  RECIPE_LIST_ATTRIBUTE,
  TARGET_RECIPES_PER_PAGE,
} from "../components/VirtualizedRecipeList/gridLayout";
import { recipesEarlyPaintScript } from "../components/VirtualizedRecipeList/recipesEarlyPaint";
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
 * On a recipe page it requests that recipe instead, and on the plan this week
 * (Monday first, as `weekStartOf`). Each is drawn in the page's `EarlySlot`.
 * Every page also asks who is signed in. Signed-out visitors
 * are skipped everywhere: `SessionSync` clears the query cache for them, which
 * would throw the early response away and fetch it twice.
 */
export const recipesEarlyFetchScript = `
(function(){
  try {
    if (location.pathname === '/' || !localStorage.getItem(${JSON.stringify(SIGNED_IN_HINT_KEY)})) return;
    var store = window.${EARLY_FETCH_GLOBAL} = { startedAt: performance.now(), responses: {} };
    var ask = function(url){
      var response = fetch(url);
      response.catch(function(){});
      store.responses[url] = response;
      return response;
    };
    ask('${SESSION_URL}');
    ${earlySlotScript}
    var recipe = /^\\/recipes\\/([0-9a-f]{24})$/i.exec(location.pathname);
    if (recipe) {
      store.recipeId = recipe[1];
      var recipeResponse = ask(${JSON.stringify(buildRecipeUrl(""))} + recipe[1]);
      ${recipeEarlyPaintScript}
      return;
    }
    if (location.pathname === '/plan' && !location.search) {
      var iso = function(offset){
        var day = new Date();
        day.setHours(12, 0, 0, 0);
        day.setDate(day.getDate() - (day.getDay() + 6) % 7 + offset);
        return day.getFullYear() + '-' + ('0' + (day.getMonth() + 1)).slice(-2) + '-' + ('0' + day.getDate()).slice(-2);
      };
      var week = store.planWeek = { start: iso(0), end: iso(6) };
      var planResponse = ask('/api/meal-plans?start=' + week.start + '&end=' + week.end);
      ${planEarlyPaintScript}
      return;
    }
    if (location.pathname !== '/recipes') return;
    var list = document.querySelector('[${RECIPE_LIST_ATTRIBUTE}]');
    if (!list) return;
    var width = list.getBoundingClientRect().width - ${RECIPE_GRID_PADDING_INLINE * 2};
    var columns = Math.max(1, Math.floor((width + ${RECIPE_GRID_GAP}) / (${RECIPE_CARD_MIN_WIDTH} + ${RECIPE_GRID_GAP})));
    var pageSize = store.recipesPageSize = Math.ceil(${TARGET_RECIPES_PER_PAGE} / columns) * columns;
    var recipesResponse = ask(${JSON.stringify(firstPageUrlPrefix)} + pageSize);
    ask('/api/recipes/tags');
    ${recipesEarlyPaintScript}
  } catch (e) {}
})();
`.trim();
