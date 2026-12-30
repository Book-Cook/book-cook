import { findDurations } from "./durations";
import { foodsIn } from "./foods";
import { readRecipeText } from "./readRecipeText";
import { searchWords } from "./searchWords";

/** What Community can be narrowed to, in the order shown. */
export const CATEGORIES = [
  "Dinner",
  "Breakfast",
  "Baking",
  "Dessert",
  "Quick",
  "Vegetarian",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Raise it when the rules change, so stored answers are worked out again. */
export const SHELF_VERSION = 2;

export type Shelf = { v: number; categories: Category[]; words: string[] };

const BREAKFAST =
  /\b(?:breakfast|brunch|pancakes?|waffles?|oatmeal|oats|porridge|granola|muesli|omelett?es?|frittatas?|french toast|scrambled eggs?|eggs benedict|shakshuka|chilaquiles|crepes?|hash browns?)\b/;
const DESSERT =
  /\b(?:desserts?|cheesecakes?|cookies?|brownies?|blondies?|ice cream|gelato|sorbet|tiramisu|fudge|truffles?|cupcakes?|doughnuts?|donuts?|macarons?|macaroons?|panna cotta|creme brulee|mousse|cobbler|crumble|baklava|churros?|trifle|pavlova|meringues?|custard|frosting|cinnamon rolls?)\b/;
const CAKE = /\b(?:cakes?|puddings?|tarts?|pies?|galettes?)\b/;
const SAVOURY_CAKE =
  /\b(?:(?:crab|fish|rice|salmon|potato|corn|tuna|hoe) cakes?|(?:yorkshire|black|corn) puddings?|(?:pot|shepherd'?s|cottage|meat|chicken|beef|steak|fish|tamale|pizza|hand) pies?|tomato (?:pie|tart)s?)\b/;
const BAKING =
  /\b(?:bak(?:ed goods|ing)|breads?|focaccia|sourdough|brioche|bagels?|buns?|muffins?|scones?|biscuits?|cookies?|brownies?|blondies?|cupcakes?|croissants?|pretzels?|cinnamon rolls?|dinner rolls?|shortbread)\b/;
/** Goes with a meal, or beside it. */
const NOT_A_MEAL =
  /\b(?:sauce|dressing|vinaigrette|dip|salsa|guacamole|hummus|pesto|marinade|rub|seasoning|spice mix|jam|chutney|pickled?s?|syrup|stock|broth|butter|smoothie|juice|lemonade|latte|coffee|tea|cocktail|margarita|snacks?|side dish|dough|crust|frosting|icing)\b/;
const MEAL =
  /\b(?:dinner|supper|lunch|main|pasta|spaghetti|lasagn[ae]|curry|stew|soup|chili|chilli|casserole|ramen|noodles?|pho|risotto|tacos?|burritos?|enchiladas?|burgers?|pizza|stir[- ]fry|roast|salad|bowls?|sandwich(?:es)?|paella|fajitas?|gnocchi|biryani|ragu|bolognese)\b/;

const HOURS_AHEAD =
  /\b(?:overnight|slow[- ]cooker|crock ?pot|marinate|proof|let (?:it )?rise|chill|freeze)\b/i;
const QUICK_SECONDS = 30 * 60;

const MEATLESS_MEAT = new Set([
  "Tofu",
  "Extra-firm tofu",
  "Silken tofu",
  "Tempeh",
]);

/** From an animal, wherever it is kept in a shop. */
const FROM_ANIMALS =
  /\b(?:fish|anchov\w*|beef|chicken|turkey|duck|goose|pork|bacon|ham|lard|suet|tallow|gelatine?|worcestershire|tuna|sardines?|mackerel|salmon|herring|oysters?|shrimps?|prawns?|clams?|mussels?|crabs?|bonito|dashi|stock|broth|bouillon|gravy|marshmallows?|caviar|roe|xo sauce|kimchi|sausages?|meatballs?|dumplings?|veal|venison|lamb|jell-?o)\b/i;
const MEATLESS_WORDING =
  /\b(?:(?:vegan|vegetarian|veggie|plant[- ]based|meatless)\s+(?:[\w-]+\s+){0,2}|(?:mushroom|vegetable|veg)\s+(?:stock|broth|bouillon|gravy)\b|oyster mushrooms?\b)[^,|(]*/gi;

const isFromAnimal = (text: string): boolean =>
  FROM_ANIMALS.test(text.replace(MEATLESS_WORDING, " "));

type RecipeText = {
  title?: string | null;
  tags?: string[] | null;
  data?: unknown;
};

/** Where a recipe belongs, and what finds it in a search. */
export const shelfFor = ({ title, tags, data }: RecipeText): Shelf => {
  const text = typeof data === "string" ? data : "";
  const { ingredients, steps } = readRecipeText(text);
  const lines = ingredients.map((ingredient) => ingredient.text);
  const foodsByLine = lines.map(foodsIn);
  const foods = foodsByLine.flat();
  const about = [title ?? "", ...(tags ?? [])]
    .join(" | ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

  const hasMeat = foods.some(
    ({ name, aisle }) => aisle === "Meat & fish" && !MEATLESS_MEAT.has(name),
  );
  const isCake = CAKE.test(about) && !SAVOURY_CAKE.test(about) && !hasMeat;
  const isDessert = DESSERT.test(about) || isCake;
  const isBreakfast = BREAKFAST.test(about);
  const isBaking =
    BAKING.test(about) ||
    (isCake && foods.some(({ name }) => /flour/i.test(name)));
  const isMeal =
    MEAL.test(about) ||
    (hasMeat && !NOT_A_MEAL.test(about) && !isBaking && !isBreakfast);

  const seconds = steps
    .flatMap((step) => [step.text, ...step.details])
    .flatMap(findDurations)
    .reduce((sum, time) => sum + (time.maxSeconds ?? time.seconds), 0);
  const isQuick =
    seconds > 0 && seconds <= QUICK_SECONDS && !HOURS_AHEAD.test(text);

  // Only when every ingredient is known: a wrong "vegetarian" is worse than none.
  const isVegetarian =
    lines.length > 1 &&
    !hasMeat &&
    !isFromAnimal(about) &&
    !lines.some(isFromAnimal) &&
    foodsByLine.every((found) => found.length > 0);

  const fits: Record<Category, boolean> = {
    Dinner: isMeal && !isDessert,
    Breakfast: isBreakfast,
    Baking: isBaking,
    Dessert: isDessert,
    Quick: isQuick,
    Vegetarian: isVegetarian,
  };
  return {
    v: SHELF_VERSION,
    categories: CATEGORIES.filter((category) => fits[category]),
    words: searchWords([title ?? "", ...foods.map(({ name }) => name)]),
  };
};
