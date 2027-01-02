import { purchaseTyped } from "./purchases";
import type { Place } from "./storage";

/**
 * Days that foods keep from the day they are bought: the careful end of the
 * USDA and FMI Food Keeper, or its closest food. Left out are foods that keep
 * for years, and jars that only spoil once opened.
 */
const KEEPS: Record<Place, string> = {
  Fridge: `
1: Ground chicken, Ground turkey, Ground beef, Ground pork, Ground lamb, Chicken breasts, Chicken thighs, Chicken drumsticks, Chicken wings, Chicken tenders, Whole chicken, Chicken, Turkey, Turkey breast, Duck breasts, Duck, Quail, Rabbit, Chicken livers, Ground veal, Salmon, Cod, Halibut, Monkfish, Swordfish, Tilapia, Sea bass, Tuna steaks, White fish, Shrimp, Scallops, Mussels, Clams, Oysters, Crab meat, Lobster, Squid, Italian sausage, Sausages, Mexican chorizo, Corn, Strawberries, Blueberries, Raspberries, Blackberries, Mixed berries, Cherries, Tortellini
2: Spinach, Kale, Swiss chard, Collard greens, Broccoli rabe, Escarole, Mesclun, Sorrel, Arugula, Watercress, Salad greens, Microgreens, Mushrooms, Shiitake mushrooms, Portobello mushrooms, Oyster mushrooms, Enoki mushrooms, Shimeji mushrooms, Chanterelle mushrooms, Morel mushrooms, Shungiku, Okra, Bok choy, Bananas, Tomatoes, Plum tomatoes, Cherry tomatoes, Apricots, Figs
3: Rotisserie chicken, Carnitas, Beef chuck, Stewing beef, Beef short ribs, Beef brisket, Beef tenderloin, Flank steak, Skirt steak, Sirloin steak, Ribeye steak, Tri-tip, Beef shank, Steak, Beef, Pork shoulder, Pork tenderloin, Pork loin, Pork chops, Pork belly, Pork ribs, Lamb shoulder, Leg of lamb, Lamb chops, Lamb steaks, Lamb shanks, Ham, Half and half, Light cream, Prosciutto, Radicchio, Endive, Lettuce, Romaine lettuce, Broccoli, Broccolini, Cauliflower, Brussels sprouts, Bean sprouts, Asparagus, Green beans, Long beans, Fava beans, Snap peas, Snow peas, Peas, Eggplant, Avocados, Kiwis, Peaches, Nectarines, Plums, Pears, Watermelon, Cantaloupe, Pineapple
4: Cucumbers, Zucchini, Yellow squash, Bell peppers, Red bell peppers, Green bell peppers, Yellow bell peppers, Orange bell peppers, Jalapeños, Serrano peppers, Habanero peppers, Scotch bonnets, Poblano peppers, Thai chilies, Red chilies, Green chilies, Coleslaw mix
5: Smoked salmon, Ham hock
7: Bacon, Pancetta, Smoked sausage, Andouille sausage, Hot dogs, Tofu, Extra-firm tofu, Silken tofu, Tempeh, Milk, Buttermilk, Oat milk, Almond milk, Soy milk, Sour cream, Mexican crema, Crème fraîche, Yogurt, Greek yogurt, Coconut yogurt, Cottage cheese, Ricotta, Mascarpone, Fresh mozzarella, Burrata, Brie, Camembert, Goat cheese, Feta, Blue cheese, Halloumi, Paneer, Oaxaca cheese, Queso fresco, Orange juice, Apple juice, Apple cider, Pineapple juice, Cranberry juice, Pomegranate juice, Tomato juice, Grapes, Mango, Papaya, Lemons, Limes, Oranges, Grapefruit, Mandarins, Pomelo, Artichokes, Beets, Cabbage, Red cabbage, Napa cabbage, Savoy cabbage, Iceberg lettuce, Celery, Fennel, Kohlrabi, Leeks, Green onions, Negi, Chives, Garlic chives, Ginger, Basil, Thai basil, Holy basil, Parsley, Cilantro, Dill, Mint, Tarragon, Marjoram, Oregano, Thyme, Rosemary, Sage
10: Radishes, Daikon
14: Pepperoni, Salami, Chorizo, Cream cheese, Turnips, Rutabaga, Celery root, Butternut squash, Acorn squash, Spaghetti squash, Kabocha squash, Pumpkin, Potatoes, Russet potatoes, Red potatoes, Baby potatoes
21: Eggs, Apples, Carrots, Parsnips, Cheddar, Monterey Jack, Colby Jack, Pepper Jack, Cheese, Swiss cheese, Gruyère, Provolone, Muenster, Gouda, Smoked gouda, Fontina, Pecorino, Cotija
30: Heavy cream, Butter, Parmesan, Mozzarella, Mexican cheese blend, Italian cheese blend, American cheese
60: Mayonnaise
90: Miso paste, White miso, Red miso, Horseradish, Ranch dressing, Italian dressing, Blue cheese dressing
120: BBQ sauce
180: Margarine, Ketchup, Strawberry jam, Raspberry jam, Apricot jam, Orange marmalade
365: Maple syrup, Mustard, Dijon mustard, Whole grain mustard, Yellow mustard, English mustard`,
  Freezer: `
30: Bacon, Pancetta, Ham, Ham hock, Sausages, Italian sausage, Smoked sausage, Andouille sausage, Hot dogs, Pepperoni, Salami
60: Salmon, Smoked salmon, Tuna steaks, Ice cream, Vanilla ice cream, Pie crust, Shortcrust pastry, Puff pastry, Filo pastry
90: Ground chicken, Ground turkey, Ground beef, Ground pork, Ground lamb, Shrimp, Scallops, Mussels, Clams, Crab meat, Lobster, Squid, Milk, Parmesan, Mozzarella, Mexican cheese blend, Italian cheese blend, Bread, Whole wheat bread, Sourdough bread, Brioche, Baguette, Crusty bread, Ciabatta
120: Beef chuck, Stewing beef, Beef short ribs, Beef brisket, Beef tenderloin, Flank steak, Skirt steak, Sirloin steak, Ribeye steak, Tri-tip, Beef shank, Steak, Beef, Pork shoulder, Pork tenderloin, Pork loin, Pork chops, Pork belly, Pork ribs, Lamb shoulder, Leg of lamb, Lamb chops, Lamb steaks, Lamb shanks, Tortillas, Flour tortillas, Corn tortillas, Pita bread, Whole wheat pita bread, Naan, Strawberries, Blueberries, Raspberries, Blackberries, Mixed berries, Cherries, Cranberries, Mango, Pineapple, Peaches
150: Tofu, Extra-firm tofu
180: Cod, Halibut, Tilapia, Sea bass, White fish, Butter, Cheddar, Monterey Jack, Swiss cheese, Gruyère, Provolone, Gouda
240: Peas, Corn, Spinach, Kale, Broccoli, Cauliflower, Green beans, Brussels sprouts, Carrots, Okra, Edamame, Cauliflower rice
270: Chicken breasts, Chicken thighs, Chicken drumsticks, Chicken wings, Chicken tenders, Chicken
365: Whole chicken, Turkey, Turkey breast`,
  Cupboard: `
1: Croissants
2: Bread, Cornbread, Whole wheat bread, Sourdough bread, Brioche, Baguette, Crusty bread, Ciabatta, Pita bread, Whole wheat pita bread, Naan, Flour tortillas, Corn tortillas, Tortillas
3: Crusty rolls, Bread rolls, Hoagie rolls, Burger buns, Hot dog buns, Bagels, English muffins
5: Bananas, Avocados, Tomatoes, Plum tomatoes, Cherry tomatoes
7: Butternut squash, Acorn squash, Spaghetti squash, Kabocha squash, Pumpkin
14: Onions, White onions, Red onions, Shallots, Pearl onions
30: Garlic, Potatoes, Russet potatoes, Red potatoes, Baby potatoes, Whole wheat flour, Whole wheat pastry flour
60: Potato chips, Tortilla chips, Marshmallows
120: Brown sugar, Dark brown sugar
180: All-purpose flour, Self-raising flour, Bread flour, Cake flour, Pastry flour, Baking powder, Olive oil, Vegetable oil, Canola oil, Neutral oil, Sunflower oil, Avocado oil, Peanut oil, Grapeseed oil, Cooking oil, Peanut butter, Raisins, Sultanas, Dried cranberries, Dried cherries, Dried apricots, Dried figs, Dates, Prunes, Corn flakes, Rice Krispies
240: Crackers, Saltines, Ritz crackers
365: Almonds, Walnuts, Pecans, Cashews, Peanuts, Pistachios, Hazelnuts, Macadamia nuts, Pine nuts, Brazil nuts, Mixed nuts, Brown rice`,
};

const COOKED: Record<Place, number | undefined> = {
  Fridge: 3,
  Freezer: 60,
  Cupboard: undefined,
};

let index: Map<string, number> | undefined;

const getIndex = (): Map<string, number> =>
  (index ??= new Map(
    Object.entries(KEEPS).flatMap(([place, lines]) =>
      lines
        .trim()
        .split("\n")
        .flatMap((line) => {
          const [days, foods] = line.split(": ");
          return foods
            .split(", ")
            .map((food): [string, number] => [
              `${place}/${food}`,
              Number(days),
            ]);
        }),
    ),
  ));

/** How many days a food keeps there, if that is worth keeping an eye on. */
export const daysKept = (name: string, place: Place): number | undefined => {
  if (/\b(?:left[- ]?overs?|cooked)\b/i.test(name)) {
    return COOKED[place];
  }
  if (/\b(?:canned|tinned|dried)\b/i.test(name)) {
    return undefined;
  }
  const fresh = name.replace(/\bfrozen\s+/i, "");
  return getIndex().get(`${place}/${purchaseTyped(fresh).key}`);
};
