// One per line: emoji, then the dishes it stands for.
const DISHES = `
🍝 pasta spaghetti lasagna lasagne ziti penne linguine fettuccine carbonara bolognese alfredo tortellini ravioli macaroni
🍕 pizza
🍔 burger hamburger cheeseburger slider
🌮 taco
🌯 burrito
🫔 tamale
🧆 falafel
🥪 sandwich panini
🥗 salad slaw coleslaw
🍜 ramen pho udon noodle
🍛 curry masala korma vindaloo biryani
🥘 paella
🍣 sushi
🍙 onigiri
🥧 pie quiche
🥞 pancake crepe
🧇 waffle
🍞 bread cornbread sourdough
🥐 croissant
🥖 baguette
🥯 bagel
🥨 pretzel
🍿 popcorn
🍳 omelette omelet frittata
🍪 cookie snickerdoodle shortbread
🍰 cake cheesecake shortcake
🧁 cupcake muffin
🍩 doughnut donut
🍫 brownie
🍮 pudding flan custard
🍨 gelato sundae
🍧 sorbet granita
🥤 smoothie milkshake
🍹 mocktail mojito margarita
🍸 martini cocktail
🍷 sangria`;

// Only when the title ends in one and names nothing beside it.
const FOODS = `
🍗 chicken
🦃 turkey
🦆 duck
🥩 steak brisket
🍖 ribs
🐟 salmon tuna cod halibut trout tilapia
🦐 shrimp prawn
🦞 lobster
🥔 potato
🌽 corn
🥦 broccoli
🍚 rice risotto
🥟 dumpling gyoza potsticker wonton
🥓 bacon`;

// Read before single words; an empty one is a name that would mislead.
const PHRASES: [string, string][] = [
  ["hot dog", "🌭"],
  ["french fries", "🍟"],
  ["potato fries", "🍟"],
  ["ice cream", "🍨"],
  ["birthday cake", "🎂"],
  ["grilled cheese", "🥪"],
  ["mac and cheese", "🍝"],
  ["macaroni and cheese", "🍝"],
  ["pad thai", "🍜"],
  ["french toast", "🍞"],
  ["sweet potato", "🍠"],
  ["fried egg", "🍳"],
  ["scrambled egg", "🍳"],
  ["hot chocolate", "☕"],
  ["garam masala", ""],
  ["shrimp cocktail", ""],
  ["fruit cocktail", ""],
  ["ice cream sandwich", ""],
  ["fish cake", ""],
  ["crab cake", ""],
  ["salmon cake", ""],
  ["tuna cake", ""],
  ["corn cake", ""],
  ["zucchini cake", ""],
  ["mushroom steak", ""],
  ["eggplant steak", ""],
  ["rice cake", ""],
  ["potato cake", ""],
  ["yorkshire pudding", ""],
  ["black pudding", ""],
  ["cauliflower steak", ""],
  ["cauliflower rice", ""],
  ["tuna steak", ""],
  ["cabbage steak", ""],
];

const singular = (word: string): string =>
  word
    .replace(/ies?$/, "y")
    .replace(/(o|sh|[^i]ch|wich)es$/, "$1")
    .replace(/([^s])s$/, "$1");

const wordsOf = (text: string): string[] =>
  (text.toLowerCase().match(/\p{L}+/gu) ?? []).map(singular);

const read = (lines: string): Map<string, string> =>
  new Map(
    lines
      .trim()
      .split("\n")
      .flatMap((line) => {
        const [emoji, ...words] = line.split(" ");
        return words.map((word): [string, string] => [singular(word), emoji]);
      }),
  );

const dishes = read(DISHES);
const foods = read(FOODS);
// Longest first, so "ice cream sandwich" is met before "ice cream".
const phrases = PHRASES.map(
  ([words, emoji]) => [` ${wordsOf(words).join(" ")}`, emoji] as const,
).sort(([a], [b]) => b.length - a.length);

/** Where a title stops naming the dish and starts describing it. */
const ASIDE =
  /[([|;:–—"“]|\s-\s|\s(?:with|in|on|over|for|from|made|topped|using)\s/i;

/**
 * The emoji of the dish a title names, or undefined unless it is clear. What
 * a dish is comes last: "Chocolate Chunk Cookies" are cookies, not chocolate.
 */
export const dishEmoji = (title: string): string | undefined => {
  const name = wordsOf(title.trim().split(ASIDE)[0]);
  while (name.at(-1) === "recipe") {
    name.pop();
  }
  const last = name.at(-1);
  if (!last) {
    return undefined;
  }
  const text = ` ${name.join(" ")}`;
  const phrase = phrases.find(([words]) => text.endsWith(words));
  if (phrase) {
    return phrase[1] || undefined;
  }
  return (
    dishes.get(last) ??
    (/ and |&/.test(`${text} ${title}`) ? undefined : foods.get(last))
  );
};
