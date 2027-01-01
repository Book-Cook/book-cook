/*
 * One per line: an emoji, then the words it stands for. "chili $" only counts
 * where the dish's name ends. A line starting with "-" lists words that would
 * otherwise mislead, such as "fish sauce", and stand for nothing.
 */

/** What a dish is. */
const DISHES = `
🍝 pasta, spaghetti, lasagna, lasagne, ziti, rigatoni, penne, linguine, fettuccine, tagliatelle, pappardelle, orzo, carbonara, bolognese, alfredo, tortellini, ravioli, macaroni, manicotti, cannelloni, gnocchi, cacio e pepe, mac and cheese, mac n cheese, stuffed shell, scampi
🍕 pizza, calzone, stromboli
🍔 burger, hamburger, cheeseburger, slider, sloppy joe
🌮 taco, tostada, quesadilla, nacho, carnita, birria, barbacoa, al pastor, huaraches, sope, gordita, chalupa, tex mex
🌯 burrito, enchilada, fajita, chimichanga, taquito, wrap
🫔 tamale
🧆 falafel, meatball
🥪 sandwich, panini, grilled cheese, blt, banh mi, reuben, po boy, cheesesteak, lobster roll, mollete, toastie
🥙 gyro, shawarma, doner, pita, souvlaki
🌭 hot dog, corn dog, bratwurst, pigs in a blanket, toad in the hole
🍟 french fry, potato fry, fries $, truffle fry, poutine
🥗 salad, slaw, coleslaw, tabbouleh, tabouli, dressing, vinaigrette, caesar
🍜 ramen, pho, udon, soba, noodle, lo mein, chow mein, pad thai, pad see ew, laksa, mazesoba, yakisoba, vermicelli
🍛 curry, masala, korma, vindaloo, biryani, dal, daal, dahl, rogan josh, katsu, saag, palak, rendang
🥘 paella, casserole, tagine, shakshuka, jambalaya, ratatouille, cassoulet, hotdish, etouffee
🍲 stew, canned chili, chili $, chilli $, chile $, chili con carne, gumbo, goulash, hot pot, hotpot, pozole, posole, stroganoff, bourguignon, pot of food
🥣 soup, chowder, bisque, broth, ramen broth, gazpacho, borscht, minestrone, pozole soup, oatmeal, porridge, granola, muesli, cereal, congee, overnight oat, stock $, sopa
🍣 sushi, sashimi, nigiri, maki, poke, sushi roll, california roll
🍙 onigiri, rice ball, musubi
🍚 fried rice, risotto, pilaf, rice bowl, bibimbap
🍱 bento
🍤 tempura, fried shrimp
🍢 kebab, kabob, kabab, skewer, satay, yakitori, oden
🍡 mochi, dango
🥟 dumpling, gyoza, potsticker, wonton, pierogi, samosa, empanada, momo, egg roll, spring roll, bao, dim sum, shumai, crab rangoon
🫕 fondue
🥧 pie, quiche, tart $, tartlet, galette, cobbler, crumble, turnover, clafoutis, strudel, baklava, hand pie, pot pie
🥞 pancake, crepe, latke, blini, flapjack, dutch baby
🧇 waffle
🥐 croissant, cronut, danish, eclair, puff pastry, beignet, cinnamon roll, cinnamon bun, sticky bun
🥖 baguette, crostini, bruschetta, garlic bread
🫓 naan, flatbread, focaccia, roti, chapati, paratha, tortilla $, tortillas $, lavash, injera
🥯 bagel
🥨 pretzel
🍞 bread, cornbread, sourdough, toast, bun, babka, brioche, challah, scone, biscuit, dinner roll, bread roll, roll, loaf, stuffing, yorkshire pudding, hush puppy, crouton
🍿 popcorn
🍳 omelette, omelet, frittata, fried egg, scrambled egg, eggs benedict, egg bite, poached egg, breakfast skillet, huevos rancheros
🍪 cookie, snickerdoodle, shortbread, macaron, macaroon, biscotti, thumbprint, gingersnap, cracker
🎂 birthday cake
🍰 cake, cheesecake, shortcake, tiramisu, trifle, gateau, torte, cupcake cake
🧁 cupcake, muffin
🍩 doughnut, donut, sufganiyot, churro
🍫 brownie, blondie, fudge
🍮 pudding, flan, custard, creme brulee, creme caramel, panna cotta, mousse, tres leches, arroz con leche
🍨 ice cream, gelato, sundae, parfait, frozen yogurt
🍦 popsicle, soft serve
🍧 sorbet, granita, sherbet, shaved ice
🍬 candy, toffee, caramels, marshmallow, brittle, taffy, rice krispies treat, rice krispie treat
🐟 fish and chip, ceviche, fish cake
🦀 crab cake
🍘 rice cake, rice cracker
🥔 potato cake, hash brown, tater tot, hasselback, potato chip
🌽 corn cake
🥒 zucchini cake
🥬 kimchi, sauerkraut
🥩 meatloaf, pot roast, black pudding, wellington
🥑 guacamole, avocado toast
🎃 spaghetti squash
🥦 cauliflower rice, cauliflower steak, cauliflower pizza crust
🥬 cabbage steak
🍄 mushroom steak
🍆 eggplant steak
- stir fry, stir fried, garam masala, tikka masala paste`;

/** What a dish is mostly made of. */
const MAINS = `
🍗 chicken, wing, drumstick, poultry, pollo, murgh, hen
🦃 turkey
🦆 duck, goose
🥩 steak, beef, brisket, short rib, sirloin, ribeye, veal, venison, bison, bulgogi, asada, roast $, prime rib, mince
🍖 rib, pork, lamb, ham, goat, mutton, pulled pork, prosciutto, carnita, schnitzel, bbq $
🥓 bacon, pancetta
🌭 sausage, chorizo, hotdog, kielbasa
🐟 fish, salmon, tuna, tuna steak, cod, halibut, trout, tilapia, snapper, sardine, mackerel, sea bass, mahi, anchovy, swordfish, haddock
🦐 shrimp, prawn, shrimp cocktail
🦞 lobster, crawfish, crayfish
🦀 crab
🦑 squid, calamari
🐙 octopus
🦪 oyster, clam, mussel, scallop
- fish sauce, oyster sauce, duck sauce, duck fat, oyster mushroom, bacon bit, chicken stock, chicken broth, beef stock, beef broth, wing it`;

/** Vegetables, fruit, grains, sweets and drinks. */
const REST = `
🥔 potato, tater, aloo
🍠 sweet potato, yam
🥦 broccoli, broccolini, cauliflower, romanesco
🥬 cabbage, kale, spinach, lettuce, chard, collard, bok choy, brussels sprout, brussel sprout, asparagus, artichoke, leek, celery, arugula, kohlrabi, bamboo shoot, fennel, green
🥕 carrot, beet, beetroot, radish, turnip, parsnip, daikon, burdock, rutabaga
🥒 cucumber, pickle, zucchini, courgette
🍅 tomato, salsa, pico de gallo, caprese, marinara, ketchup
🥑 avocado
🍆 eggplant, aubergine, baingan, baba ganoush
🌽 corn, elote, polenta, grit, hominy
🫑 bell pepper, stuffed pepper, red pepper, green pepper, poblano
🌶️ jalapeno, habanero, chili, chilli, chile, chilies, chillies, chipotle, hot sauce, sriracha, gochujang, harissa
🍄 mushroom, portobello
🎃 pumpkin, squash, butternut, kabocha
🫛 pea, green bean, edamame, snap pea
🫘 bean, lentil, chickpea, hummus, frijole
🥚 egg
🍚 rice, arroz
🌾 quinoa, couscous, barley, bulgur, farro, oat
🥜 peanut butter, peanut, satay sauce
🌰 almond, walnut, pecan, cashew, pistachio, hazelnut, chestnut, nut
🍎 apple, applesauce
🍐 pear
🍊 orange, tangerine, mandarin, clementine, grapefruit, pomelo, marmalade
🍋 lemonade, limeade, key lime, lemon bar, lemon curd
🍌 banana, plantain
🍉 watermelon
🍈 melon, cantaloupe, honeydew
🍇 grape, raisin
🍓 strawberry, raspberry, berry, fruit cocktail
🫐 blueberry, blackberry, acai
🍒 cherry, cranberry
🍑 peach, apricot, nectarine, plum
🥭 mango, papaya
🍍 pineapple
🥝 kiwi
🥥 coconut
🍫 chocolate, milk chocolate, chocolate chip, cocoa, nutella, magic shell, snickers, butterfinger, s more, smore
🍮 caramel, butterscotch, dulce de leche
☕ coffee, espresso, latte, cappuccino, mocha, macchiato, hot chocolate, hot cocoa
🍵 tea, matcha
🫖 chai
🧋 boba, bubble tea
🥤 smoothie, milkshake, shake, soda, slush, slushie, frappe
🧃 juice, agua fresca
🍹 mocktail, mojito, margarita, punch, pina colada, daiquiri, spritz, sunrise
🍸 cocktail, martini, negroni, cosmopolitan
🍷 sangria, mulled wine
🥃 old fashioned, whiskey sour
🥛 horchata, eggnog, lassi, milk $
🫙 jam, jelly $, preserve, chutney
🥣 yogurt, yoghurt, raita, tzatziki
🍲 crock pot, slow cooker
🥖 panko
- apple cider vinegar, rice vinegar, rice wine, coconut oil, coconut milk, peanut oil, corn starch, corn syrup, chili oil, chilli oil, chili crisp, chili powder, chile powder, jelly doughnut, nut milk, orange peel, slow cooker recipe`;

/** Flavours, which name a dish only when nothing else does. */
const FLAVOURS = `
🧄 garlic
🧅 onion, shallot
🫚 ginger
🍋 lemon, lime, citrus
🍯 honey
🧈 butter, ghee
🧀 cheese, cheddar, parmesan, feta, mozzarella, burrata, brie, ricotta, paneer, queso, halloumi, gouda, cream cheese
🫒 olive, tapenade
🌿 pesto, basil, mint, cilantro, parsley, rosemary, thyme, herb, sage, dill, chimichurri
🧂 salt, seasoning, spice, rub $
🥛 milk, cream, buttermilk
🍦 whipped cream, vanilla
🍷 wine
🍺 beer
🥃 bourbon, whiskey
🫙 sauce, relish, gravy, aioli, mayo, mayonnaise, glaze, syrup, marinade
🥣 bowl, dip, batter
🌱 vegan, vegetarian, tofu, tempeh, seitan
🍖 bbq, barbecue
🥗 veggie, vegetable
🥐 pastry
🍰 frosting, icing, dessert
🍹 drink
🍳 breakfast, brunch
🥡 leftover, takeout, takeaway
- olive oil, butter lettuce, butter bean`;

const singular = (word: string): string =>
  word
    .replace(/ies?$/, "y")
    .replace(/(o|sh|[^i]ch|wich)es$/, "$1")
    .replace(/([^s])s$/, "$1");

const wordsOf = (text: string): string[] =>
  (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/&/g, " and ")
      .match(/\p{L}+|\$/gu) ?? []
  ).map(singular);

type Meaning = { emoji: string; rank: number };

let meanings: Map<string, Meaning> | undefined;
let longest = 1;

/** Read on first use, so pages that never need it don't pay for it. */
const getMeanings = (): Map<string, Meaning> => {
  if (!meanings) {
    const read = new Map<string, Meaning>();
    [DISHES, MAINS, REST, FLAVOURS].forEach((lines, rank) => {
      for (const line of lines.trim().split("\n")) {
        const space = line.indexOf(" ");
        const symbol = line.slice(0, space);
        for (const name of line.slice(space).split(",")) {
          const words = wordsOf(name);
          const key = words.join(" ");
          longest = Math.max(longest, words.length);
          if (!read.has(key)) {
            read.set(key, { emoji: symbol === "-" ? "" : symbol, rank });
          }
        }
      }
    });
    meanings = read;
  }
  return meanings;
};

/** The last of the best-ranked words: a "chicken noodle soup" is a soup. */
const readDish = (text: string): string | undefined => {
  const known = getMeanings();
  const words = [...wordsOf(text), "$"];
  let best: Meaning | undefined;
  for (let at = 0; at < words.length;) {
    let size = Math.min(longest, words.length - at);
    let found: Meaning | undefined;
    for (; size > 0; size--) {
      found = known.get(words.slice(at, at + size).join(" "));
      if (found) {
        break;
      }
    }
    if (found?.emoji && (!best || found.rank <= best.rank)) {
      best = found;
    }
    at += size || 1;
  }
  return best?.emoji;
};

/** Where a title stops naming the dish and starts describing it. */
const ASIDE =
  /[([|;:–—"“]|\s-\s|\s(?:with|in|on|over|for|from|made|topped|using)\s/i;

/** What a dish does without: "nut-free", "no egg". */
const WITHOUT = /\p{L}+[- ]free\b|\bno[- ]\p{L}+|\bwithout\b.*/giu;

/**
 * The emoji for the dish a title names, or undefined when it names no food
 * known here. What the dish is beats what is in it, which beats its flavour.
 */
export const dishEmoji = (title: string): string | undefined => {
  const text = title
    .slice(0, 200)
    .replace(WITHOUT, " ")
    .replace(/\brecipes?\b/gi, " ")
    .trim();
  return readDish(text.split(ASIDE)[0]) ?? readDish(text);
};

/** The emoji for a meal written in the plan without a recipe. */
export const mealEmoji = (meal: string): string => dishEmoji(meal) ?? "🍽️";

export const DEFAULT_EMOJI = "🍲";

/** Given by the app, not chosen; older recipes have either. */
const DEFAULTS = ["", DEFAULT_EMOJI, "🍽️"];

export const isDefaultEmoji = (emoji: string): boolean =>
  DEFAULTS.includes(emoji);

/** The longest emoji a recipe can have; the flag of Wales takes 14. */
export const MAX_EMOJI_LENGTH = 20;

const VARIATION = "\uFE0F";

/**
 * A default emoji the cook picked on purpose, told apart from one nobody
 * chose by an extra mark that doesn't show.
 */
export const asPicked = (emoji: string): string =>
  isDefaultEmoji(emoji) ? emoji + VARIATION : emoji;

export const isSameEmoji = (a: string, b: string): boolean =>
  a.replaceAll(VARIATION, "") === b.replaceAll(VARIATION, "");

/** A stored recipe with the emoji its title calls for, unless one was picked. */
export const withDishEmoji = <T extends object>(recipe: T): T => {
  const { title, emoji } = recipe as { title?: unknown; emoji?: unknown };
  const isPicked = typeof emoji === "string" && !isDefaultEmoji(emoji);
  if (typeof title !== "string" || isPicked) {
    return recipe;
  }
  const dish = dishEmoji(title);
  return dish ? { ...recipe, emoji: dish } : recipe;
};
