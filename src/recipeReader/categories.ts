import { MAX_TAGS } from "src/utils/collections";
import { COMMUNITY_TAGS, type CommunityTag } from "src/utils/communityTags";
import { type DishName, dishNames, writtenNames } from "./dishNames";
import { findDurations } from "./durations";
import { type Food, foodsIn } from "./foods";
import { readRecipeText } from "./readRecipeText";
import { searchWords } from "./searchWords";

/** Raise it when the rules change, so stored answers are worked out again. */
export const SHELF_VERSION = 7;

export type Shelf = {
  v: number;
  tags: CommunityTag[];
  /** What its title and tags call it, for tags that come from cooks. */
  dishes: DishName[];
  /** Those of the title and the tags: what it is, not what is in it. */
  mainWords: string[];
  /** Those and the ingredients'. */
  words: string[];
};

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

/** What a dish's name, or its cook's own tags, says about it. */
const NAMED: Partial<Record<CommunityTag, RegExp>> = {
  snacks:
    /\b(?:snacks?|appeti[sz]ers?|dips?|guacamole|hummus|nachos|popcorn|energy (?:balls?|bites?)|spring rolls?|samosas?|bruschetta)\b/,
  drinks:
    /\b(?:drinks?|smoothies?|juices?|lemonade|lattes?|coffee|tea|cocktails?|margaritas?|milkshakes?|hot chocolate|punch|sangria|mojitos?)\b(?! (?:cake|rub|cookies?|tart|loaf))/,
  italian:
    /\b(?:italian|lasagn[ae]|carbonara|bolognese|ragu|risotto|gnocchi|tiramisu|pesto|parmigiana|parmesan|focaccia|cacio e pepe|puttanesca|arrabb?iata|minestrone|osso buco|piccata|marsala|alfredo|ravioli|caprese|cannoli|panna cotta|saltimbocca|bruschetta|margherita)\b/,
  mexican:
    /\b(?:mexican|tacos?|burritos?|enchiladas?|quesadillas?|fajitas?|tamales?|pozole|carnitas|barbacoa|guacamole|chilaquiles|elote|tostadas?|al pastor|carne asada|birria|churros?|tex[- ]mex|huevos rancheros)\b/,
  indian:
    /\b(?:indian|tikka|masala|biryani|korma|vindaloo|saag|palak|paneer|dal|dhal|daal|tandoori|butter chicken|rogan josh|samosas?|naan|chana|aloo|raita|bhaji|madras|jalfrezi|dosa)\b/,
  chinese:
    /\b(?:chinese|kung pao|chow mein|lo mein|mapo|szechuan|sichuan|general tso'?s|sweet and sour|dumplings?|wontons?|char siu|dan dan|hot and sour|egg fried rice|peking|cantonese|congee|egg rolls?|bao)\b/,
  japanese:
    /\b(?:japanese|ramen|sushi|teriyaki|udon|soba|katsu|tempura|miso|donburi|gyudon|oyakodon|yakitori|yakisoba|okonomiyaki|onigiri|gyoza|tonkatsu|matcha|poke)\b/,
  thai: /\b(?:thai|pad (?:thai|see ew|kra pao)|tom (?:yum|kha)|massaman|panang|larb|satay|som tam)\b/,
  korean:
    /\b(?:korean|kimchi|bibimbap|bulgogi|japchae|tteokbokki|gochujang|kimbap|galbi|jjigae)\b/,
  vietnamese:
    /\b(?:vietnamese|pho|banh mi|bun cha|summer rolls?|goi cuon|bo kho)\b/,
  greek:
    /\b(?:greek|gyros?|souvlaki|moussaka|tzatziki|spanakopita|pastitsio|avgolemono|dolmades|baklava)\b/,
  french:
    /\b(?:french (?!fries|toast|beans?)|ratatouille|bourguignon|coq au vin|quiche|cassoulet|bouillabaisse|crepes?|souffle|nicoise|croque|gratin|dauphinoise|provencal|creme brulee|croissants?|madeleines?|confit|tarte tatin)\b/,
  spanish:
    /\b(?:spanish|paella|gazpacho|tapas|patatas bravas|tortilla espanola|croquetas?|romesco)\b/,
  "middle eastern":
    /\b(?:middle eastern|lebanese|turkish|persian|israeli|shakshuka|falafel|hummus|shawarma|kebabs?|kofta|tabb?oul[ei]h?|fattoush|baba gh?anoush|za'?atar|mujadd?ara)\b/,
  moroccan: /\b(?:moroccan|tagine|couscous|harissa|harira|chermoula)\b/,
  caribbean:
    /\b(?:caribbean|jamaican|cuban|jerk|escovitch|ackee|callaloo|ropa vieja|mofongo)\b/,
  southern:
    /\b(?:southern|cajun|creole|gumbo|jambalaya|grits|cornbread|fried chicken|pulled pork|biscuits and gravy|collard greens|hush puppies)\b/,
  british:
    /\b(?:british|english|irish|scottish|welsh|shepherd'?s pie|cottage pie|fish and chips|yorkshire puddings?|bangers|toad in the hole|sticky toffee|scones?|beef wellington|cornish past(?:y|ies)|eton mess|full english|crumpets?|haggis|victoria sponge)\b/,
  tofu: /\b(?:tofu|tempeh)\b/,
  eggs: /\b(?:(?<!fried )eggs?(?! (?:rolls?|noodles?|fried rice))|omelett?es?|frittatas?|quiche|shakshuka)\b/,
  beans:
    /\b(?:(?<!green |vanilla |coffee )beans?|chickpeas?|lentils?|dal|dhal|daal|chana|falafel|hummus)\b/,
  mushrooms: /\bmushrooms?\b/,
  potatoes: /\b(?<!sweet )(?:potato(?:es)?|gnocchi|fries|hash browns?|aloo)\b/,
  cheese:
    /\b(?:cheese|cheesy|mac and cheese|parmesan|mozzarella|feta|halloumi|paneer|ricotta|cheddar|quesadillas?)\b(?!cake)/,
  chocolate:
    /\b(?:chocolate|cocoa|brownies?|fudge|nutella|mocha|devil'?s food)\b/,
  pasta:
    /\b(?:pasta|spaghetti|lasagn[ae]|penne|rigatoni|fettuccine|linguine|tagliatelle|pappardelle|orzo|macaroni|mac and cheese|ravioli|tortellini|cannelloni|carbonara|bolognese|cacio e pepe|alfredo|ziti|farfalle|fusilli|orecchiette|gnocchi)\b/,
  noodles:
    /\b(?:noodles?|ramen|udon|soba|pho|pad thai|pad see ew|chow mein|lo mein|dan dan|japchae|yakisoba|vermicelli)\b/,
  rice: /\b(?:rice(?! (?:noodles?|paper|vinegar|cakes?|krispies?))|risotto|biryani|paella|pilaf|jambalaya|bibimbap|sushi|donburi|onigiri|congee|poke)\b/,
  soup: /\b(?:soups?|chowder|bisque|broth|ramen|pho|minestrone|gazpacho|laksa|tom (?:yum|kha)|gumbo|pozole|borscht)\b/,
  salad:
    /\b(?:salads?|slaw|coleslaw|tabb?oul[ei]h?|fattoush|caprese|som tam)\b/,
  curry:
    /\b(?:curry|curries|curried|tikka masala|korma|vindaloo|massaman|panang|butter chicken|rogan josh|madras|jalfrezi|katsu curry)\b/,
  stew: /\b(?:stews?|chil[ie]|chilli|tagine|goulash|ragout|bourguignon|cassoulet|casseroles?|hot ?pot|coq au vin|jjigae)\b(?! (?:oil|flakes?|sauce|crisp|powder|garlic|lime))/,
  pizza: /\b(?:pizzas?|calzones?|flatbreads?)\b/,
  tacos: /\b(?:tacos?|burritos?|quesadillas?|fajitas?|tostadas?)\b/,
  burgers:
    /\b(?:burgers?|cheeseburgers?|hamburgers?|sliders?|smash ?burgers?)\b/,
  sandwiches:
    /\b(?:sandwich(?:es)?|blt|paninis?|grilled cheese|banh mi|wraps?|toasties?|subs?|hoagies?|sloppy joes?|croque|gyros?)\b/,
  bread:
    /\b(?:(?<!banana )breads?(?! (?:pudding|crumbs?|sauce))|focaccia|sourdough|brioche|bagels?|buns?|naan|rolls?(?<=dinner rolls?)|baguettes?|challah|ciabatta|cornbread)\b/,
  cakes:
    /\b(?:cakes?|cupcakes?|cheesecakes?|gateau|bundt|victoria sponge|banana bread|muffins?|brownies?|blondies?|loaf cake)\b/,
  cookies:
    /\b(?:cookies?|biscotti|shortbread|snickerdoodles?|macarons?|macaroons?)\b/,
  pies: /\b(?:pies?|tarts?|galettes?|quiche|tarte tatin|cobbler|pasties)\b/,
  sauces:
    /\b(?:sauces?|dressing|vinaigrette|pesto|salsa|marinade|gravy|aioli|mayo(?:nnaise)?|chutney|chimichurri|tzatziki|jam)\b$|\b(?:homemade|easy) (?:[\w-]+ )?(?:sauce|dressing|pesto|salsa)\b/,
  vegan: /\b(?:vegan|plant[- ]based)\b/,
  "gluten free": /\bgluten[- ]free\b/,
  "one pot": /\b(?:one[- ](?:pot|pan)|sheet[- ]pan|skillet|traybake)\b/,
  "slow cooker": /\b(?:slow[- ]cook(?:er|ed)|crock ?pot)\b/,
  "air fryer": /\bair[- ]?(?:fryer|fried)\b/,
  grilled:
    /\b(?:grilled (?!cheese)|bbq|barbecued?|kebabs?|skewers?|char[- ]?grilled|satay|yakitori)\b/,
  "no bake": /\bno[- ]bake\b/,
  spicy:
    /\b(?:spicy|hot and sour|jerk|buffalo|sriracha|vindaloo|szechuan|sichuan|kung pao|gochujang|harissa|nduja|arrabb?iata|cajun)\b/,
};

/** Meat is also told from the ingredients, as a dish may not say. */
const MEATS: Partial<Record<CommunityTag, RegExp>> = {
  chicken: /\bchicken\b/i,
  beef: /\b(?:beef|steaks?|brisket|short ribs?|sirloin|ribeye|chuck|oxtail|burgers?|bolognese)\b/i,
  pork: /\b(?:pork|bacon|ham|prosciutto|pancetta|chorizo|guanciale|carnitas|sausages?|char siu)\b/i,
  lamb: /\b(?:lamb|mutton)\b/i,
  turkey: /\bturkey\b/i,
  seafood:
    /\b(?:seafood|fish|salmon|tuna|cod|tilapia|halibut|trout|haddock|snapper|sea ?bass|mackerel|sardines?|shrimps?|prawns?|crabs?|lobsters?|scallops?|clams?|mussels?|squid|calamari|octopus|oysters?|sushi|poke)\b/i,
};
/** "turkey burger" is turkey, not beef. */
const MADE_OF_ANOTHER =
  /\b(turkey|chicken|vegan|vegetarian|veggie|mushroom|black bean|lentil|tofu|salmon|fish|cauliflower) (?:burgers?|steaks?|bacon|sausages?|ham|bolognese)\b/g;

const meatsOf = (about: string, foods: Food[]): CommunityTag[] => {
  const named = about.replace(MADE_OF_ANOTHER, "$1");
  const kinds = Object.entries(MEATS) as [CommunityTag, RegExp][];
  const inTitle = kinds.filter(([, words]) => words.test(named));
  const found =
    inTitle.length > 0
      ? inTitle
      : kinds.filter(([, words]) =>
          foods.some(
            ({ name, aisle }) => aisle === "Meat & fish" && words.test(name),
          ),
        );
  return found.map(([tag]) => tag);
};

type RecipeText = {
  title?: string | null;
  tags?: string[] | null;
  data?: unknown;
};

/** Where a recipe belongs, and what finds it in a search. */
export const shelfFor = ({ title, tags, data }: RecipeText): Shelf => {
  const written = (tags ?? []).slice(0, MAX_TAGS);
  const text = typeof data === "string" ? data : "";
  const { ingredients, steps } = readRecipeText(text);
  const lines = ingredients.map((ingredient) => ingredient.text);
  const foodsByLine = lines.map(foodsIn);
  const foods = foodsByLine.flat();
  const about = [title ?? "", ...written]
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

  const isMeatless = /\b(?:vegan|vegetarian|veggie|meatless)\b/.test(about);
  const fits: Partial<Record<CommunityTag, boolean>> = {
    dinner: isMeal && !isDessert,
    breakfast: isBreakfast,
    dessert: isDessert,
    baking: isBaking,
    quick: isQuick,
    cakes: NAMED.cakes?.test(about) && !SAVOURY_CAKE.test(about),
    vegetarian:
      isVegetarian || (isMeatless && !hasMeat && !isFromAnimal(about)),
    ...Object.fromEntries(
      (isMeatless || isVegetarian ? [] : meatsOf(about, foods)).map((tag) => [
        tag,
        true,
      ]),
    ),
  };
  const kinds = COMMUNITY_TAGS.filter(
    (tag) => fits[tag] ?? NAMED[tag]?.test(about) ?? false,
  );
  const named = [title ?? "", ...kinds];
  return {
    v: SHELF_VERSION,
    tags: kinds,
    dishes: [
      ...new Map(
        [...writtenNames(written), ...dishNames(title ?? "")].map((dish) => [
          dish.key,
          dish,
        ]),
      ).values(),
    ],
    mainWords: searchWords(named),
    words: searchWords([...named, ...foods.map(({ name }) => name)]),
  };
};
