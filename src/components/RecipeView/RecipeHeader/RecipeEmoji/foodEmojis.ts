export type EmojiOption = {
  emoji: string;
  name: string;
  /**
   * What it can be found by, name included: lowercase, a space before each
   * word so that one search tells whether any word starts with the text typed.
   */
  words: string;
};

// One per line: emoji, name, then extra search words after a "|". Kept in
// order of kind: meals, breads, meats, vegetables, fruit, sweets, drinks.
const LINES = `
🍲 Stew|pot soup casserole hotpot chili broth goulash
🥘 Paella|pan curry skillet rice casserole tagine shakshuka
🍛 Curry|rice indian masala tikka korma dal thai
🍜 Noodles|noodle soup ramen pho udon bowl asian broth
🍝 Pasta|spaghetti italian bolognese carbonara noodles lasagna penne linguine fettuccine alfredo marinara
🍕 Pizza|slice italian cheese pepperoni margherita
🍔 Burger|hamburger cheeseburger beef patty slider
🌮 Taco|mexican tortilla carnitas
🌯 Burrito|wrap mexican tortilla
🫔 Tamale|mexican masa corn
🥙 Pita|gyro shawarma kebab wrap flatbread
🧆 Falafel|meatball chickpea balls
🌭 Hot dog|sausage bratwurst
🍟 Fries|chips french potato
🥪 Sandwich|sub toast lunch panini blt
🥗 Salad|green healthy caesar vegan bowl lettuce slaw
🫕 Fondue|cheese melted dip
🥣 Bowl|cereal oatmeal porridge soup breakfast granola oats yogurt
🍚 Rice|bowl steamed pilaf risotto
🍙 Rice ball|onigiri japanese
🍘 Rice cracker|japanese senbei
🍣 Sushi|japanese nigiri fish roll
🍱 Bento|japanese lunch box prep
🥟 Dumpling|gyoza potsticker chinese pierogi wonton
🍢 Oden|skewer kebab japanese satay
🍡 Dango|skewer sweet japanese mochi
🥡 Takeout|chinese box takeaway leftovers stir fry
🥧 Pie|pastry quiche pot apple pumpkin tart
🍿 Popcorn|snack movie
🍳 Fried egg|eggs cooking pan breakfast omelette omelet scrambled frittata
🥚 Egg|eggs boiled deviled
🥞 Pancakes|pancake breakfast syrup crepe hotcakes
🧇 Waffle|breakfast belgian
🥓 Bacon|breakfast pork
🍞 Bread|loaf toast sourdough banana baking
🥐 Croissant|french pastry breakfast
🥖 Baguette|french bread garlic
🫓 Flatbread|naan pita roti tortilla focaccia
🥨 Pretzel|snack salty
🥯 Bagel|breakfast cream cheese
🧀 Cheese|cheddar parmesan mac macaroni feta mozzarella
🧈 Butter|dairy
🍯 Honey|sweet jar syrup
🍗 Chicken|drumstick poultry leg wing turkey fried roast thigh
🍖 Meat on bone|ribs bbq barbecue lamb pork
🥩 Steak|beef meat red cut brisket roast
🐔 Hen|chicken poultry
🦃 Turkey|thanksgiving poultry
🦆 Duck|poultry
🐄 Cow|beef
🐖 Pig|pork ham
🐑 Sheep|lamb mutton
🐟 Fish|salmon tuna cod seafood trout tilapia halibut
🍤 Fried shrimp|prawn tempura seafood
🦐 Shrimp|prawn seafood scampi
🦞 Lobster|seafood
🦀 Crab|seafood
🦑 Squid|calamari seafood
🐙 Octopus|seafood
🦪 Oyster|seafood shellfish clam mussel scallop
🍥 Fish cake|narutomaki japanese
🥕 Carrot|vegetable root
🥦 Broccoli|vegetable green cauliflower
🥬 Leafy greens|kale spinach cabbage lettuce vegetable chard
🥒 Cucumber|pickle vegetable zucchini courgette
🍅 Tomato|vegetable salsa sauce marinara
🥑 Avocado|guacamole toast
🍆 Eggplant|aubergine vegetable
🥔 Potato|vegetable mashed
🍠 Sweet potato|yam roasted
🌽 Corn|maize cob vegetable
🫑 Bell pepper|capsicum vegetable stuffed
🌶️ Chili pepper|hot spicy jalapeno chilli
🧄 Garlic|flavoring
🧅 Onion|flavoring shallot
🫚 Ginger|root spice
🫛 Peas|pea pod edamame green
🍄 Mushroom|fungus
🎃 Pumpkin|halloween squash fall autumn
🫘 Beans|bean kidney legume lentil chickpea hummus
🥜 Peanuts|peanut nut butter
🌰 Chestnut|nut
🫒 Olive|oil mediterranean greek
🌿 Herbs|herb basil mint parsley cilantro pesto thyme rosemary green
🌾 Grain|wheat flour rice quinoa barley
🧂 Salt|seasoning spice rub
🥫 Canned food|can tin soup sauce
🫙 Jar|jam preserve pickle sauce dressing
🍎 Apple|red fruit
🍏 Green apple|fruit
🍐 Pear|fruit
🍊 Orange|tangerine mandarin citrus fruit
🍋 Lemon|citrus lime fruit
🍌 Banana|fruit
🍉 Watermelon|summer fruit
🍇 Grapes|grape fruit
🍓 Strawberry|berry fruit
🫐 Blueberries|blueberry berry fruit
🍒 Cherries|cherry fruit
🍑 Peach|fruit cobbler
🥭 Mango|tropical fruit
🍍 Pineapple|tropical fruit
🥥 Coconut|tropical
🥝 Kiwi|fruit
🍈 Melon|cantaloupe honeydew fruit
🍪 Cookie|biscuit chocolate chip baking snickerdoodle
🍰 Cake|shortcake slice dessert cheesecake
🎂 Birthday cake|celebration dessert party
🧁 Cupcake|muffin dessert baking frosting
🍩 Doughnut|donut dessert
🍫 Chocolate|bar brownie cocoa dessert fudge
🍬 Candy|sweet toffee
🍭 Lollipop|candy sweet
🍮 Custard|flan pudding dessert caramel creme brulee
🍦 Soft serve|ice cream dessert
🍨 Ice cream|gelato sundae dessert
🍧 Shaved ice|sorbet granita dessert
🥮 Moon cake|autumn chinese festival
☕ Coffee|hot cocoa espresso latte tea
🍵 Tea|green matcha
🫖 Teapot|tea chai
🧋 Bubble tea|boba milk
🥛 Milk|glass dairy
🧃 Juice|box
🥤 Smoothie|cup soda straw shake milkshake
🍹 Tropical drink|cocktail punch mocktail
🍸 Cocktail|martini gin vodka
🍷 Wine|red glass sangria
🥂 Champagne|toast celebration clinking prosecco
🍾 Bubbly|champagne bottle celebration
🍺 Beer|mug ale
🥃 Whiskey|bourbon tumbler glass
🍶 Sake|japanese bottle
🧉 Mate|yerba
🧊 Ice|cube cold iced
🍽️ Plate|dinner meal cutlery dish
🍴 Fork and knife|cutlery dinner
🥄 Spoon|cutlery
🔪 Knife|chop prep
🥢 Chopsticks|asian
🧑‍🍳 Cook|chef kitchen
🔥 Fire|hot grill bbq spicy grilled
⏲️ Timer|quick minutes slow
❤️ Heart|love favorite valentine
⭐ Star|favorite best
🌱 Seedling|vegan vegetarian plant
🏕️ Camping|outdoor campfire
🧺 Picnic|basket summer
🎄 Christmas|holiday tree
🎉 Party|celebration appetizer`;

/** Reads lines of "emoji name|extra search words". */
export const parseEmojis = (lines: string): EmojiOption[] =>
  lines
    .trim()
    .split("\n")
    .map((line) => {
      const [title, extra = ""] = line.split("|");
      const space = title.indexOf(" ");
      const name = title.slice(space + 1);
      return {
        emoji: title.slice(0, space),
        name,
        words: ` ${name} ${extra}`.toLowerCase(),
      };
    });

export const FOOD_EMOJIS: EmojiOption[] = parseEmojis(LINES);
