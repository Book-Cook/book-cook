export type Aisle =
  | "Produce"
  | "Meat & fish"
  | "Dairy & eggs"
  | "Bakery"
  | "Frozen"
  | "Cupboard"
  | "Baking"
  | "Spices"
  | "Drinks"
  | "Tap";

/**
 * Every food, as it is written on a shopping list, followed by the ways
 * recipes say it. Each wording means exactly one food; anything that could be
 * two is left out, because an unknown food is better than a wrong one.
 *
 * "red pepper #" only counts when there is a number of them, and "pepper ~"
 * only when there isn't: "1 red pepper", "1 tsp pepper".
 */
export const FOODS: Record<Aisle, string> = {
  Produce: `
Pomelo: pomelo
Jackfruit: jackfruit
Long beans: long bean
Lime leaves: kaffir lime leaf, makrut lime leaf, lime leaf
Garlic: garlic, garlic clove, garlic head
Onions: onion, yellow onion, brown onion, sweet onion, vidalia onion, spanish onion
White onions: white onion
Red onions: red onion, purple onion
Green onions: green onion, spring onion, scallion, salad onion, scallion white, scallion green, green onion white, green onion top
Shallots: shallot, eschalot, french shallot, banana shallot
Leeks: leek
Pearl onions: pearl onion
Garlic chives: garlic chive
Potatoes: potato, white potato, yellow potato, gold potato, yukon gold potato, waxy potato, maris piper potato, floury potato
Russet potatoes: russet potato, baking potato, idaho potato
Red potatoes: red potato
Baby potatoes: baby potato, new potato, fingerling potato
Sweet potatoes: sweet potato, purple sweet potato, yam
Carrots: carrot, baby carrot
Celery: celery, celery stick, celery rib, rib celery
Celery root: celery root, celeriac
Bell peppers: bell pepper, sweet pepper, mini sweet pepper, capsicum
Red bell peppers: red bell pepper, red capsicum, sweet red pepper, red pepper #
Green bell peppers: green bell pepper, green capsicum, green pepper #
Yellow bell peppers: yellow bell pepper, yellow capsicum, yellow pepper #
Orange bell peppers: orange bell pepper, orange pepper #
Jalapeños: jalapeno, jalapeno pepper, jalapeno chili
Serrano peppers: serrano, serrano pepper, serrano chili
Habanero peppers: habanero, habanero pepper, habanero chili
Scotch bonnets: scotch bonnet, scotch bonnet pepper, scotch bonnet chili
Poblano peppers: poblano, poblano pepper, poblano chili
Thai chilies: thai chili, thai red chili, bird eye chili, thai bird chili, thai bird eye chili
Red chilies: red chili
Green chilies: green chili
Tomatoes: tomato, vine tomato, beefsteak tomato, heirloom tomato, salad tomato
Plum tomatoes: plum tomato, roma tomato
Cherry tomatoes: cherry tomato, grape tomato, baby plum tomato
Tomatillos: tomatillo
Cucumbers: cucumber, english cucumber, persian cucumber, english seedless cucumber, seedless cucumber, kirby cucumber, european cucumber
Zucchini: zucchini, courgette, zucchini noodle
Yellow squash: yellow squash, summer squash
Butternut squash: butternut squash
Winter squash: winter squash
Acorn squash: acorn squash
Spaghetti squash: spaghetti squash
Kabocha squash: kabocha, kabocha squash
Pumpkin: pumpkin
Eggplant: eggplant, aubergine, japanese eggplant
Broccoli: broccoli, broccoli crown
Broccolini: broccolini, tenderstem broccoli
Broccoli rabe: broccoli rabe, rapini
Cauliflower: cauliflower
Brussels sprouts: brussels sprout, brussel sprout
Cabbage: cabbage, green cabbage, white cabbage
Red cabbage: red cabbage, purple cabbage
Napa cabbage: napa cabbage, chinese cabbage
Savoy cabbage: savoy cabbage
Bok choy: bok choy, baby bok choy, pak choi
Coleslaw mix: coleslaw mix
Spinach: spinach, baby spinach
Kale: kale, curly kale, lacinato kale, tuscan kale, cavolo nero
Swiss chard: swiss chard, chard, rainbow chard
Collard greens: collard green, collard
Arugula: arugula, rocket, baby arugula
Watercress: watercress
Lettuce: lettuce, green leaf lettuce, butter lettuce, bibb lettuce, boston lettuce
Romaine lettuce: romaine, romaine lettuce, cos lettuce, baby gem lettuce, little gem lettuce
Iceberg lettuce: iceberg lettuce, iceberg
Salad greens: salad green, mixed green, spring mix, mixed salad leaf, salad leaf, mixed salad green
Microgreens: microgreen
Radicchio: radicchio
Endive: endive, belgian endive
Escarole: escarole
Mesclun: mesclun
Sorrel: sorrel
Fennel: fennel, fennel bulb
Mushrooms: mushroom, button mushroom, white mushroom, cremini, cremini mushroom, crimini mushroom, baby bella mushroom, chestnut mushroom, white button mushroom, brown mushroom
Shiitake mushrooms: shiitake, shiitake mushroom
Portobello mushrooms: portobello, portobello mushroom
Oyster mushrooms: oyster mushroom
Enoki mushrooms: enoki, enoki mushroom
Shimeji mushrooms: shimeji, shimeji mushroom
Chanterelle mushrooms: chanterelle, chanterelle mushroom, golden chanterelle, golden chanterelle mushroom
Morel mushrooms: morel, morel mushroom
Asparagus: asparagus
Green beans: green bean, french bean, haricot vert, string bean
Snap peas: snap pea, sugar snap pea, sugar snap
Snow peas: snow pea, mangetout
Peas: pea, green pea, garden pea, petit pois
Fava beans: fava bean, broad bean
Corn: corn, sweet corn, sweetcorn, corn kernel, sweet corn kernel, corn cob, corn ear
Okra: okra
Artichokes: artichoke, globe artichoke, baby artichoke
Beets: beet, beetroot, red beet, golden beet
Radishes: radish
Daikon: daikon, daikon radish
Turnips: turnip
Jerusalem artichokes: jerusalem artichoke, sunchoke
Jicama: jicama
Chestnuts: chestnut
Parsnips: parsnip
Rutabaga: rutabaga, swede
Kohlrabi: kohlrabi
Bean sprouts: bean sprout, beansprout, mung bean sprout
Lemongrass: lemongrass, lemon grass
Galangal: galangal
Fresh turmeric: fresh turmeric, turmeric root
Avocados: avocado, hass avocado
Lemons: lemon, lemon juice, lemon zest, lemon peel, lemon rind, juice lemon, meyer lemon, lemon twist
Limes: lime, lime juice, lime zest, lime peel, juice lime
Oranges: orange, navel orange, orange zest, orange peel, orange rind
Grapefruit: grapefruit
Mandarins: mandarin, clementine, tangerine, satsuma
Apples: apple, green apple, red apple, granny smith apple, granny smith, honeycrisp apple, gala apple, fuji apple, bramley apple
Pears: pear, bosc pear
Bananas: banana
Plantains: plantain
Peaches: peach
Nectarines: nectarine
Plums: plum
Apricots: fresh apricot
Cherries: cherry, sweet cherry, sweet red cherry
Grapes: grape, red grape, green grape
Strawberries: strawberry
Blueberries: blueberry
Raspberries: raspberry
Blackberries: blackberry
Cranberries: cranberry
Mixed berries: mixed berry, berry
Pineapple: pineapple
Mango: mango
Papaya: papaya
Green papaya: green papaya
Kiwis: kiwi, kiwi fruit, kiwifruit
Pomegranate: pomegranate, pomegranate seed, pomegranate aril
Watermelon: watermelon
Cantaloupe: cantaloupe
Figs: fresh fig
Rhubarb: rhubarb
Shiso: shiso
Thai basil: thai basil
Holy basil: holy basil, thai holy basil
Pandan leaves: pandan leaf, pandan
Negi: negi, tokyo negi, negi white, tokyo negi white, negi green top, negi top
Shungiku: shungiku, chrysanthemum green
Curry leaves: curry leaf
Cilantro: cilantro
Chives: chive
`,
  "Meat & fish": `
Chicken breasts: chicken breast, chicken breast fillet, chicken breast half, chicken cutlet, chicken breast meat, chicken crown
Chicken thighs: chicken thigh, chicken thigh fillet, chicken thigh meat
Chicken drumsticks: chicken drumstick, chicken leg
Chicken wings: chicken wing
Chicken tenders: chicken tender, chicken tenderloin
Whole chicken: whole chicken, roasting chicken
Rotisserie chicken: rotisserie chicken
Chicken: chicken, chicken meat
Ground chicken: ground chicken, chicken mince, minced chicken
Ground turkey: ground turkey, turkey mince, minced turkey
Turkey: turkey, whole turkey
Turkey breast: turkey breast
Duck: duck, whole duck
Quail: quail
Rabbit: rabbit
Chicken livers: chicken liver
Duck breasts: duck breast
Chicken skin: chicken skin
Chicken fat: chicken fat, schmaltz
Beef fat: beef fat, beef tallow, tallow, beef dripping
Pork fat: pork fat
Duck fat: duck fat
Ground beef: ground beef, beef mince, minced beef, ground chuck, hamburger meat
Beef chuck: beef chuck, chuck roast, beef chuck roast, chuck steak, beef chuck steak
Stewing beef: beef stew meat, stewing beef, stew meat, stewing steak, braising steak, braising beef
Beef short ribs: beef short rib, short rib
Beef brisket: beef brisket, brisket
Beef tenderloin: beef tenderloin, beef fillet, filet mignon, tenderloin steak
Flank steak: flank steak, beef flank steak
Skirt steak: skirt steak
Sirloin steak: sirloin steak, sirloin, beef sirloin, top sirloin steak
Ribeye steak: ribeye, ribeye steak, rib eye steak
Tri-tip: tri tip, tri tip roast, beef tri tip roast, beef tri tip
Beef shank: beef shank, beef shin
Steak: steak, beef steak
Beef: beef
Ground pork: ground pork, pork mince, minced pork
Pork shoulder: pork shoulder, pork butt, boston butt, pork shoulder meat
Pork tenderloin: pork tenderloin, pork fillet
Pork loin: pork loin, pork loin roast, pork sirloin roast
Pork chops: pork chop, pork loin chop
Pork belly: pork belly
Pork ribs: pork rib, spare rib, baby back rib, pork spare rib
Carnitas: pork carnitas, carnitas
Ham: ham, deli ham, ham steak
Ham hock: ham hock
Bacon: bacon, streaky bacon, bacon rasher, bacon strip, smoked bacon, smoked streaky bacon
Slab bacon: slab bacon
Salt pork: salt pork
Pancetta: pancetta
Prosciutto: prosciutto, parma ham
Italian sausage: italian sausage, ground italian sausage, sweet italian sausage, hot italian sausage, spicy italian sausage, mild italian sausage, italian sausage meat
Sausages: sausage, pork sausage, cumberland sausage, breakfast sausage, sausage meat
Smoked sausage: smoked sausage, kielbasa
Andouille sausage: andouille, andouille sausage
Chorizo: chorizo, spanish chorizo, chorizo sausage
Mexican chorizo: mexican chorizo
Pepperoni: pepperoni
Salami: salami
Black pudding: black pudding
Hot dogs: hot dog, frankfurter
Ground lamb: ground lamb, lamb mince, minced lamb
Lamb shoulder: lamb shoulder, shoulder of lamb
Leg of lamb: leg of lamb, lamb leg
Lamb chops: lamb chop, lamb cutlet
Lamb steaks: lamb steak
Lamb shanks: lamb shank
Ground veal: ground veal
Salmon: salmon, salmon fillet, salmon filet
Smoked salmon: smoked salmon
Cod: cod, cod fillet
Salt cod: salt cod, bacalao
Monkfish: monkfish, monkfish fillet
Swordfish: swordfish, swordfish steak
Halibut: halibut, halibut fillet
Tilapia: tilapia, tilapia fillet
Sea bass: sea bass, sea bass fillet
Tuna steaks: tuna steak, ahi tuna
White fish: white fish, white fish fillet
Shrimp: shrimp, prawn, jumbo shrimp, king prawn, tiger prawn
Scallops: scallop, sea scallop, bay scallop
Mussels: mussel
Oysters: oyster, shucked oyster
Clams: clam, littleneck clam
Crab meat: crab, crab meat, crabmeat, lump crab meat
Lobster: lobster, lobster tail
Squid: squid, calamari
Tofu: tofu, firm tofu
Extra-firm tofu: extra firm tofu
Silken tofu: silken tofu, soft tofu, silken firm tofu
Tempeh: tempeh
`,
  "Dairy & eggs": `
Smoked gouda: smoked gouda, smoked gouda cheese
Burrata: burrata, burrata cheese
Eggs: egg, egg yolk, egg white, yolk, hard boiled egg, egg wash, hard cooked egg
Milk: milk, skim milk, semi skimmed milk, skimmed milk
Buttermilk: buttermilk
Heavy cream: heavy cream, heavy whipping cream, whipping cream, double cream, thickened cream
Light cream: light cream, single cream
Half and half: half half
Sour cream: sour cream, soured cream
Crème fraîche: creme fraiche
Mexican crema: crema, mexican crema, mexican cream
Whipped cream: whipped cream
Butter: butter, sweet butter
Ghee: ghee, clarified butter
Vegan butter: vegan butter, dairy free butter, plant based butter, non dairy butter
Margarine: margarine
Greek yogurt: greek yogurt, greek style yogurt, whole milk greek yogurt
Yogurt: yogurt, whole milk yogurt
Coconut yogurt: coconut yogurt
Cream cheese: cream cheese, philadelphia cream cheese
Vegan cream cheese: vegan cream cheese, dairy free cream cheese
Cottage cheese: cottage cheese
Ricotta: ricotta, ricotta cheese, whole milk ricotta, whole milk ricotta cheese, part skim ricotta, part skim ricotta cheese
Mascarpone: mascarpone, mascarpone cheese
Parmesan: parmesan, parmesan cheese, parmigiano reggiano, parmesan reggiano, parmigiano
Vegan parmesan: vegan parmesan, vegan parmesan cheese
Pecorino: pecorino, pecorino romano, pecorino cheese, pecorino romano cheese, romano cheese
Mozzarella: mozzarella, mozzarella cheese, low moisture mozzarella, low moisture mozzarella cheese, part skim mozzarella, part skim mozzarella cheese
Fresh mozzarella: fresh mozzarella, buffalo mozzarella, fresh mozzarella cheese
Cheddar: cheddar, cheddar cheese, sharp cheddar, sharp cheddar cheese, mature cheddar, white cheddar, white cheddar cheese, mild cheddar, part skim sharp cheddar, sharp white cheddar cheese, mild cheddar cheese
Monterey Jack: monterey jack, monterey jack cheese, jack cheese
Colby Jack: colby jack, colby jack cheese
Pepper Jack: pepper jack, pepper jack cheese
Mexican cheese blend: mexican cheese, mexican cheese blend, mexican blend cheese
Italian cheese blend: italian cheese blend, italian blend cheese
Swiss cheese: swiss cheese
Gruyère: gruyere, gruyere cheese
Provolone: provolone, provolone cheese
Muenster: muenster, muenster cheese
Gouda: gouda, gouda cheese
Fontina: fontina, fontina cheese
Brie: brie, brie cheese
Camembert: camembert
Feta: feta, feta cheese
Goat cheese: goat cheese, chevre
Blue cheese: blue cheese, gorgonzola, stilton, gorgonzola cheese, stilton cheese
Halloumi: halloumi, halloumi cheese
Paneer: paneer
Queso fresco: queso fresco, mexican queso fresco
Cotija: cotija, cotija cheese
Oaxaca cheese: oaxaca cheese
American cheese: american cheese
Cheese: cheese
Oat milk: oat milk
Almond milk: almond milk, vanilla almond milk
Soy milk: soy milk, soya milk
`,
  Bakery: `
Whole wheat pita bread: whole wheat pita, whole wheat pita bread
Bread: bread, white bread, sandwich bread
Whole wheat bread: whole wheat bread, wholemeal bread
Sourdough bread: sourdough, sourdough bread, sourdough loaf
Brioche: brioche, brioche bread
Baguette: baguette, french bread, french baguette
Crusty bread: crusty bread, crusty loaf
Ciabatta: ciabatta, ciabatta roll, ciabatta loaf
Crusty rolls: crusty roll
Bread rolls: bread roll, white bread roll, dinner roll
Hoagie rolls: hoagie roll, sub roll
Burger buns: burger bun, hamburger bun, brioche bun, brioche burger bun
Hot dog buns: hot dog bun
Pita bread: pita, pita bread, pitta, pitta bread
Naan: naan, naan bread
Cornbread: cornbread, cornbread crumb
Flour tortillas: flour tortilla
Corn tortillas: corn tortilla
Tortillas: tortilla
Bagels: bagel
English muffins: english muffin
Croissants: croissant
Pizza dough: pizza dough
Ladyfingers: ladyfinger, savoiardi, lady finger
`,
  Frozen: `
Puff pastry: puff pastry
Pie crust: pie crust, pie dough, pie shell
Shortcrust pastry: shortcrust pastry
Filo pastry: filo, phyllo, filo pastry, phyllo dough, phyllo pastry
Vanilla ice cream: vanilla ice cream
Ice cream: ice cream
Edamame: edamame
Cauliflower rice: cauliflower rice
Tater tots: tater tot
`,
  Cupboard: `
Corn flakes: corn flake cereal
Giardiniera: giardiniera
Pizza sauce: pizza sauce
Shrimp paste: shrimp paste, fermented shrimp paste
Sweet soy sauce: sweet soy sauce, kecap manis
Thai chili paste: thai chili paste, nam prik pao
Jaggery: jaggery
Chana dal: chana dal
Urad dal: urad dal
Olive oil: olive oil, virgin olive oil, evoo
Vegetable oil: vegetable oil
Canola oil: canola oil, rapeseed oil
Walnut oil: walnut oil
Corn oil: corn oil
Safflower oil: safflower oil
Neutral oil: neutral oil, neutral cooking oil, flavorless oil, flavourless oil
Sunflower oil: sunflower oil
Avocado oil: avocado oil
Coconut oil: coconut oil
Peanut oil: peanut oil, groundnut oil
Grapeseed oil: grapeseed oil, grape seed oil
Sesame oil: sesame oil, dark sesame oil, asian sesame oil, oriental sesame oil, toasted sesame oil
Hazelnut oil: hazelnut oil
Mustard oil: mustard oil
Truffle oil: truffle oil
Chili oil: chili oil
Chili crisp: chili crisp, crispy chili oil
Chili garlic oil: chili garlic oil, garlic chili oil
Cooking oil: oil, cooking oil, frying oil
Cooking spray: cooking spray, oil spray, olive oil spray, nonstick spray, non stick spray, nonstick cooking spray, non stick cooking spray, vegetable oil spray
Shortening: shortening, vegetable shortening
Lard: lard
White vinegar: white vinegar, distilled white vinegar, distilled vinegar
Apple cider vinegar: apple cider vinegar, cider vinegar
Balsamic vinegar: balsamic vinegar
Balsamic glaze: balsamic glaze
Red wine vinegar: red wine vinegar
White wine vinegar: white wine vinegar
Champagne vinegar: champagne vinegar
Raspberry vinegar: raspberry vinegar
Tarragon vinegar: tarragon vinegar
Rice vinegar: rice vinegar, rice wine vinegar, seasoned rice vinegar, unseasoned rice vinegar
Sherry vinegar: sherry vinegar
Black vinegar: black vinegar, chinese black vinegar, chinkiang vinegar, chinkiang black vinegar
Vinegar: vinegar
Soy sauce: soy sauce, soya sauce, koikuchi soy sauce, japanese soy sauce
Dark soy sauce: dark soy sauce
Usukuchi soy sauce: usukuchi soy sauce, usukuchi
Tamari: tamari
Coconut aminos: coconut amino
Fish sauce: fish sauce, asian fish sauce, thai fish sauce, vietnamese fish sauce, nam pla, nuoc mam
Vegetarian fish sauce: vegetarian fish sauce, vegan fish sauce
Oyster sauce: oyster sauce
Hoisin sauce: hoisin, hoisin sauce
Worcestershire sauce: worcestershire, worcestershire sauce
Teriyaki sauce: teriyaki sauce
Ponzu: ponzu, ponzu sauce
Yuzu juice: yuzu juice
Yuzu kosho: yuzu kosho
Hot sauce: hot sauce, tabasco, tabasco sauce, frank's hot sauce, buffalo sauce
Sriracha: sriracha, sriracha sauce
Chili garlic sauce: chili garlic sauce
Sweet chili sauce: sweet chili sauce, thai sweet chili sauce
Sambal oelek: sambal oelek, sambal
Gochujang: gochujang, gochujang paste
Doubanjiang: doubanjiang
Miso paste: miso, miso paste
White miso: white miso, white miso paste
Red miso: red miso, red miso paste
Harissa: harissa, harissa paste
Red curry paste: red curry paste, thai red curry paste, red thai curry paste
Green curry paste: green curry paste, thai green curry paste, green thai curry paste
Tamarind paste: tamarind paste, tamarind concentrate, tamarind
Enchilada sauce: enchilada sauce, red enchilada sauce
Taco sauce: taco sauce
BBQ sauce: bbq sauce, barbecue sauce, barbeque sauce
Peanut sauce: peanut sauce
Ketchup: ketchup, tomato ketchup
Mayonnaise: mayonnaise, mayo, kewpie mayonnaise, kewpie mayo
Vegan mayonnaise: vegan mayonnaise, vegan mayo
Dijon mustard: dijon mustard, dijon, dijon style mustard
Whole grain mustard: whole grain mustard, wholegrain mustard, grainy mustard, stone ground mustard
Yellow mustard: yellow mustard, american mustard
English mustard: english mustard
Mustard: mustard
Horseradish: horseradish
Ranch dressing: ranch dressing, ranch
Blue cheese dressing: blue cheese dressing
Italian dressing: italian dressing
Pesto: pesto, basil pesto
Salsa: salsa, red salsa, tomato salsa
Salsa verde: salsa verde
Pico de gallo: pico de gallo, pico de gallo salsa
Relish: relish, pickle relish
Pickles: pickle, dill pickle, gherkin
Pickled jalapeños: pickled jalapeno
Capers: caper
Olives: olive
Black olives: black olive
Green olives: green olive
Kalamata olives: kalamata olive, kalamata
Sun-dried tomatoes: sun dried tomato, sundried tomato
Roasted red peppers: roasted red pepper, roasted red bell pepper
Artichoke hearts: artichoke heart
Hearts of palm: heart of palm
Crushed tomatoes: crushed tomato
Passata: passata, tomato passata
Tomato sauce: tomato sauce
Marinara sauce: marinara, marinara sauce, pasta sauce, spaghetti sauce
Tomato puree: tomato puree
Tomato paste: tomato paste
Sun-dried tomato paste: sun dried tomato puree, sundried tomato puree, sun dried tomato paste
Chipotles in adobo: chipotle adobo, chipotle pepper adobo, chipotle chili adobo, chipotle adobo sauce, chipotle pepper adobo sauce
Canned pumpkin: pumpkin puree
Black beans: black bean
Kidney beans: kidney bean, red kidney bean, dark red kidney bean
Pinto beans: pinto bean
Cannellini beans: cannellini bean, cannellini, white kidney bean
Navy beans: navy bean, haricot bean
Great northern beans: great northern bean
Butter beans: butter bean, lima bean
Refried beans: refried bean, black refried bean
Baked beans: baked bean
Chickpeas: chickpea, garbanzo, garbanzo bean
Lentils: lentil, brown lentil, green lentil, puy lentil, french lentil
Red lentils: red lentil, split red lentil
Split peas: split pea, green split pea, yellow split pea
Coconut milk: coconut milk
Coconut cream: coconut cream
Tuna: tuna
Anchovies: anchovy, anchovy fillet
Anchovy paste: anchovy paste
Sardines: sardine
Chicken broth: chicken broth, chicken stock, chicken bone broth, white chicken stock
Beef broth: beef broth, beef stock, beef bone broth
Vegetable broth: vegetable broth, vegetable stock, veggie broth, veg stock
Fish stock: fish stock, seafood stock
Broth: broth, stock
Chicken bouillon: chicken bouillon, chicken bouillon cube, chicken bouillon powder, chicken stock cube, better than bouillon chicken, chicken bullion
Beef bouillon: beef bouillon, beef bouillon cube, beef stock cube
Vegetable bouillon: vegetable bouillon, vegetable stock cube, vegetable bouillon cube
Tomato bouillon: tomato bouillon, chicken tomato bouillon
Dashi: dashi, dashi stock, dashi powder
Onion soup mix: onion soup mix, french onion soup mix
Cream of mushroom soup: cream of mushroom soup, condensed cream of mushroom soup
Cream of chicken soup: cream of chicken soup, condensed cream of chicken soup
Gravy: gravy
Rice: rice, white rice, long grain rice, long grain white rice
Basmati rice: basmati, basmati rice, white basmati rice
Jasmine rice: jasmine rice, white jasmine rice, thai jasmine rice
Brown rice: brown rice, long grain brown rice
Arborio rice: arborio, arborio rice, risotto rice
Sushi rice: sushi rice, short grain rice, japanese short grain rice, short grain white rice
Sticky rice: sticky rice, glutinous rice, sweet rice
Wild rice: wild rice
Quinoa: quinoa, red quinoa, white quinoa
Couscous: couscous
Pearl couscous: pearl couscous, israeli couscous
Bulgur: bulgur, bulgur wheat
Farro: farro
Pearl barley: barley, pearl barley
Polenta: polenta
Grits: grit
Pasta: pasta
Spaghetti: spaghetti, spaghetti pasta
Linguine: linguine
Fettuccine: fettuccine, fettucine, fettuccini, fettuccine noodle
Tagliatelle: tagliatelle
Bucatini: bucatini
Angel hair pasta: angel hair, angel hair pasta
Penne: penne, penne pasta
Rigatoni: rigatoni
Ziti: ziti
Fusilli: fusilli, rotini
Macaroni: macaroni, elbow macaroni, macaroni pasta, elbow macaroni shell, elbow pasta
Farfalle: farfalle, bow tie pasta
Orzo: orzo, orzo pasta
Pasta shells: pasta shell, shell pasta
Jumbo pasta shells: jumbo shell, jumbo pasta shell
Orecchiette: orecchiette
Lasagna noodles: lasagna noodle, lasagne sheet, lasagna sheet
Egg noodles: egg noodle
Noodles: noodle, knife cut noodle
Gnocchi: gnocchi, potato gnocchi
Tortellini: tortellini, cheese tortellini
Ramen noodles: ramen, ramen noodle
Udon noodles: udon, udon noodle
Soba noodles: soba, soba noodle
Rice noodles: rice noodle, instant rice noodle, pad thai rice noodle, brown rice noodle, flat rice noodle
Rice vermicelli: rice vermicelli, vermicelli rice noodle, vermicelli noodle, rice vermicelli noodle
Glass noodles: glass noodle, cellophane noodle
Rice paper: rice paper, rice paper wrapper
Egg roll wrappers: egg roll wrapper
Wonton wrappers: wonton wrapper
Japanese rice cakes: japanese rice cake, kiri mochi
Nori: nori, nori seaweed
Kombu: kombu
Bonito flakes: bonito flake, katsuobushi
Tenkasu: tenkasu, agedama
Aburaage: aburaage
Umeboshi: umeboshi
Bamboo shoots: bamboo shoot
Water chestnuts: water chestnut
Kimchi: kimchi
Sauerkraut: sauerkraut
Dried shrimp: dried shrimp
Dried shiitake mushrooms: dried shiitake, dried shiitake mushroom
Dried porcini mushrooms: dried porcini, dried porcini mushroom
Dried morels: dried morel, dried morel mushroom
Panko: panko, panko breadcrumb, panko bread crumb
Breadcrumbs: breadcrumb, bread crumb
Matzo meal: matzo meal, matzoh meal
Italian breadcrumbs: italian breadcrumb, italian bread crumb, italian seasoned breadcrumb, italian style breadcrumb
Croutons: crouton
Tortilla chips: tortilla chip
Tostadas: tostada, tostada shell
Taco shells: taco shell
Potato chips: potato chip
Saltines: saltine, saltine cracker
Ritz crackers: ritz cracker
Crackers: cracker
Pretzels: pretzel
Corn husks: corn husk
Popcorn: popcorn, popcorn kernel
Granola: granola
Rolled oats: oat, rolled oat, old fashioned oat, old fashioned rolled oat, porridge oat
Quick oats: quick oat, quick cooking oat, instant oat
Steel-cut oats: steel cut oat
Corn flakes: corn flake, cornflake
Rice Krispies: rice krispy, rice krispie, crisp rice cereal, rice krispy cereal
Honey: honey, runny honey, clear honey
Maple syrup: maple syrup
Agave: agave, agave nectar, agave syrup
Peanut butter: peanut butter, creamy peanut butter, smooth peanut butter, crunchy peanut butter, drippy peanut butter
Almond butter: almond butter
Cashew butter: cashew butter
Nutella: nutella, chocolate hazelnut spread
Biscoff spread: biscoff spread, cookie butter
Tahini: tahini, tahini paste
Strawberry jam: strawberry jam
Raspberry jam: raspberry jam
Apricot jam: apricot jam, apricot preserve
Orange marmalade: marmalade, orange marmalade
Cranberry sauce: cranberry sauce
Applesauce: applesauce, apple sauce
Almonds: almond, slivered almond, flaked almond, almond flake
Walnuts: walnut, walnut half
Pecans: pecan, pecan half
Cashews: cashew, cashew nut
Peanuts: peanut
Pistachios: pistachio
Hazelnuts: hazelnut
Macadamia nuts: macadamia, macadamia nut
Pine nuts: pine nut
Brazil nuts: brazil nut
Mixed nuts: mixed nut
Sesame seeds: sesame seed, white sesame seed
Black sesame seeds: black sesame seed
Pumpkin seeds: pumpkin seed, pepita
Sunflower seeds: sunflower seed
Chia seeds: chia, chia seed
Flaxseed: flaxseed, flax seed, linseed
Ground flaxseed: ground flaxseed, flaxseed meal, flax meal, ground flax, ground flax seed, ground flaxseed meal
Hemp seeds: hemp seed, hemp heart
Raisins: raisin, golden raisin
Currants: currant, dried currant
Sultanas: sultana
Dried cranberries: dried cranberry, craisin
Dried cherries: dried cherry
Freeze-dried strawberries: freeze dried strawberry, freeze dried strawberry powder
Dried apricots: dried apricot
Dried figs: dried fig
Dates: date, medjool date
Prunes: prune
Maraschino cherries: maraschino cherry
Marshmallows: marshmallow, mini marshmallow
Protein powder: protein powder, vanilla protein powder
Crispy fried onions: french fried onion, crispy onion, crispy fried onion
Sweet red bean paste: red bean paste, sweet red bean paste, anko
`,
  Baking: `
Rose syrup: rose syrup, rooh afza
Wheat bran: wheat bran
Self-raising flour: white self raising flour
All-purpose flour: flour, all purpose flour, white flour, ap flour
Self-raising flour: self raising flour, self rising flour
Bread flour: bread flour, strong white bread flour, strong white flour, strong bread flour
Cake flour: cake flour
Pastry flour: pastry flour
Whole wheat flour: whole wheat flour, wholemeal flour, white whole wheat flour
Whole wheat pastry flour: whole wheat pastry flour
Gluten-free flour: gluten free flour, gluten free all purpose flour, gluten free flour blend
Almond flour: almond flour, ground almond, almond meal
Buckwheat flour: buckwheat flour
Coconut flour: coconut flour
Oat flour: oat flour
Rye flour: rye flour
Semolina: semolina, semolina flour
Rice flour: rice flour, white rice flour
Glutinous rice flour: glutinous rice flour, sweet rice flour, mochiko
Chickpea flour: chickpea flour, besan, gram flour
Tapioca starch: tapioca starch, tapioca flour
Potato starch: potato starch
Cornstarch: cornstarch, corn starch, cornflour
Arrowroot: arrowroot, arrowroot powder, arrowroot starch
Cornmeal: cornmeal, yellow cornmeal
Masa harina: masa harina, corn masa harina
Sugar: sugar, granulated sugar, white sugar, white granulated sugar, cane sugar, granulated white sugar, granulated cane sugar
Superfine sugar: caster sugar, superfine sugar, golden caster sugar, castor sugar, super fine sugar, superfine caster sugar, superfine white sugar, superfine white cane sugar, superfine cane sugar
Brown sugar: brown sugar, light brown sugar
Dark brown sugar: dark brown sugar
Powdered sugar: powdered sugar, icing sugar, confectioner sugar
Turbinado sugar: turbinado, turbinado sugar, demerara sugar, demerara
Coarse sugar: coarse sugar, sparkling sugar
Coconut sugar: coconut sugar
Palm sugar: palm sugar
Pearl sugar: pearl sugar
Molasses: molasses, unsulphured molasses, black treacle, treacle
Corn syrup: corn syrup, light corn syrup
Dark corn syrup: dark corn syrup
Golden syrup: golden syrup
Baking powder: baking powder
Baking soda: baking soda, bicarbonate of soda, bicarb, bicarb soda, bicarbonate soda
Cream of tartar: cream of tartar
Active dry yeast: active dry yeast, dry yeast, yeast, active dried yeast
Instant yeast: instant yeast, instant dry yeast, bread machine yeast, fast action yeast, rapid rise yeast, fast action dried yeast, platinum yeast, instant dried yeast
Sourdough starter: sourdough starter
Gelatin: gelatin, gelatine, gelatin powder, silver gelatin, gold gelatin, powdered gelatin
Agar agar: agar agar, agar, agar agar powder, agar powder
Xanthan gum: xanthan gum
Vanilla extract: vanilla, vanilla extract, vanilla essence, bourbon vanilla extract
Vanilla bean paste: vanilla bean paste, vanilla paste
Vanilla beans: vanilla bean, vanilla pod, vanilla bean caviar, vanilla bean seed, vanilla seed
Almond extract: almond extract
Peppermint extract: peppermint extract
Lemon extract: lemon extract
Coconut extract: coconut extract
Rose water: rose water, rosewater
Cocoa powder: cocoa powder, cocoa
Dutch-process cocoa: dutch process cocoa powder, dutch process cocoa, dutch processed cocoa powder, dutch processed cocoa
Chocolate chips: chocolate chip, semi sweet chocolate chip, semisweet chocolate chip, mini chocolate chip, mini semi sweet chocolate chip, semi sweet mini chocolate chip
Dark chocolate chips: dark chocolate chip, bittersweet chocolate chip
Milk chocolate chips: milk chocolate chip
White chocolate chips: white chocolate chip
Dark chocolate: dark chocolate, bittersweet chocolate, dark chocolate bar
Semi-sweet chocolate: semi sweet chocolate, semisweet chocolate, semi sweet chocolate bar, semisweet chocolate bar
Milk chocolate: milk chocolate, milk chocolate bar
White chocolate: white chocolate, white chocolate bar
Unsweetened chocolate: unsweetened chocolate, baking chocolate
Chocolate: chocolate, chocolate chunk, chocolate bar
Vegan dark chocolate: dairy free dark chocolate, vegan dark chocolate
Espresso powder: espresso powder, instant espresso powder, instant espresso
Condensed milk: condensed milk
Evaporated milk: evaporated milk
Powdered milk: powdered milk, milk powder, dry milk powder, dried milk powder
Dulce de leche: dulce de leche
Caramel sauce: caramel sauce, salted caramel sauce, salted caramel
Shredded coconut: shredded coconut, desiccated coconut, coconut flake, flaked coconut, dried coconut, desiccated coconut flake
Vanilla pudding mix: vanilla pudding mix, instant vanilla pudding mix, instant vanilla pudding
Sprinkles: sprinkle, rainbow sprinkle
Food coloring: food coloring, food colouring, gel food coloring, food coloring gel
Graham crackers: graham cracker, graham cracker crumb
Digestive biscuits: digestive biscuit
Oreos: oreo, oreo cookie
Biscoff cookies: biscoff cookie, biscoff, lotus biscoff cookie, speculoos cookie
Candy canes: candy cane
`,
  Spices: `
Dried lavender: lavender, lavender bud
Fenugreek leaves: kasoori methi
White peppercorns: white peppercorn
Pink peppercorns: pink peppercorn
Green peppercorns: green peppercorn
Mango powder: mango powder, amchur, amchur powder
Red chili powder: red chili powder
Salt: salt, table salt
Kosher salt: kosher salt
Sea salt: sea salt, coarse sea salt
Flaky sea salt: flaky sea salt, flaky salt, flaked sea salt, maldon salt, sea salt flake
Himalayan salt: himalayan salt, himalayan pink salt, pink himalayan salt
Black pepper: black pepper, pepper ~
Black peppercorns: black peppercorn, peppercorn, whole black pepper
White pepper: white pepper
Sichuan peppercorns: sichuan peppercorn, szechuan peppercorn, sichuan pepper, szechuan pepper
Cinnamon: cinnamon, ceylon cinnamon, vietnamese cinnamon
Cinnamon sticks: cinnamon stick, mexican cinnamon stick, stick cinnamon, stick of mexican cinnamon
Cassia bark: cassia bark, cassia
Nutmeg: nutmeg
Mace: mace, ground mace
Juniper berries: juniper berry
Nigella seeds: nigella seed
Fleur de sel: fleur de sel
Bouquet garni: bouquet garni
Cloves: clove ~, whole clove
Ground cloves: ground clove
Allspice: allspice
Allspice berries: allspice berry
Ground ginger: ground ginger, ginger powder
Cardamom: cardamom
Cardamom pods: cardamom pod, green cardamom pod, green cardamon pod, cardamon pod, green cardamom, cardamom seed, green cardamom seed
Star anise: star anise
Cumin: cumin
Cumin seeds: cumin seed
Ground coriander: ground coriander, coriander powder
Coriander seeds: coriander seed
Mustard seeds: mustard seed, black mustard seed, brown mustard seed, yellow mustard seed
Mustard powder: mustard powder, dry mustard, ground mustard, dry mustard powder
Fennel seeds: fennel seed
Caraway seeds: caraway seed, caraway
Celery seed: celery seed
Celery salt: celery salt
Fenugreek: fenugreek, fenugreek seed
Dried fenugreek leaves: kasuri methi, dried fenugreek leaf, fenugreek leaf
Poppy seeds: poppy seed, poppyseed
Turmeric: turmeric
Paprika: paprika, sweet paprika
Smoked paprika: smoked paprika, sweet smoked paprika
Cayenne: cayenne, cayenne pepper
Chili powder: chili powder
Hot chili powder: hot chili powder
Kashmiri chili powder: kashmiri chili powder
Chipotle powder: chipotle powder, chipotle chili powder, ground chipotle, ground chipotle pepper, ground chipotle chili
Ancho chili powder: ancho chili powder, ancho powder, ground ancho, ground ancho chili
Red pepper flakes: red pepper flake, chili flake, red chili flake, crushed red pepper, hot pepper flake, hot red pepper flake, red hot pepper flake, chili pepper flake
Gochugaru: gochugaru, korean chili flake, korean red pepper flake
Aleppo pepper: aleppo pepper
Dried guajillo chiles: guajillo, guajillo pepper, guajillo chili
Dried ancho chiles: ancho, ancho pepper, ancho chili
Dried arbol chiles: arbol, arbol pepper, arbol chili, chili de arbol
Dried pasilla chiles: pasilla, pasilla chili, pasilla pepper
Dried chilies: dried chili, dried red chili
Dried Kashmiri chilies: dried kashmiri chili
Garlic powder: garlic powder, granulated garlic
Garlic salt: garlic salt
Onion powder: onion powder, granulated onion
Curry powder: curry powder, madras curry powder
Garam masala: garam masala
Italian seasoning: italian seasoning, italian seasoning blend, italian herb seasoning
Herbes de Provence: herbes de provence
Mixed herbs: dried mixed herb
Taco seasoning: taco seasoning, taco seasoning mix
Cajun seasoning: cajun seasoning
Old Bay: old bay, old bay seasoning
Everything bagel seasoning: everything bagel seasoning
Steak seasoning: montreal steak seasoning, steak seasoning
Poultry seasoning: poultry seasoning
Ranch seasoning: ranch seasoning, ranch seasoning mix
Pumpkin pie spice: pumpkin pie spice, pumpkin spice
Apple pie spice: apple pie spice
Mixed spice: mixed spice
Chinese five spice: five spice, chinese five spice
Za'atar: za'atar, zaatar
Sumac: sumac
Shichimi togarashi: shichimi togarashi, shichimi, togarashi
Ichimi togarashi: ichimi togarashi, ichimi
Saffron: saffron, saffron thread
Asafoetida: asafoetida, hing, asafetida
MSG: msg
Nutritional yeast: nutritional yeast, nutritional yeast flake
Liquid smoke: liquid smoke
Bay leaves: bay leaf, bay leave
Citric acid: citric acid
Ascorbic acid: ascorbic acid, ascorbic acid powder
Malic acid: malic acid, malic acid crystal, malic acid powder
Sodium citrate: sodium citrate
Onion flakes: dried minced onion, minced dried onion, onion flake, dried onion flake
`,
  Drinks: `
White wine: white wine, dry white wine
Champagne: champagne
Rice wine: rice wine
Red wine: red wine, dry red wine
Sherry: sherry, dry sherry
Marsala: marsala, marsala wine, dry marsala wine
Madeira: madeira, madeira wine
Port: port, port wine, ruby port
Dry vermouth: dry vermouth, dry white vermouth
Sweet vermouth: sweet vermouth, red vermouth, sweet red vermouth
Shaoxing wine: shaoxing wine, chinese cooking wine, shaoxing rice wine, shaoxing
Sake: sake, cooking sake
Mirin: mirin
Beer: beer, lager
Stout: stout, guinness
Rum: rum, white rum
Dark rum: dark rum
Bourbon: bourbon, bourbon whiskey
Brandy: brandy, cognac
Vodka: vodka
Gin: gin
Campari: campari
Kirsch: kirsch
Angostura bitters: angostura bitter, angostura
Tequila: tequila, tequila blanco, blanco tequila, silver tequila
Orange liqueur: orange liqueur, triple sec, cointreau, grand marnier
Coffee liqueur: coffee liqueur, kahlua
Orange bitters: orange bitter
Grenadine: grenadine
Simple syrup: simple syrup
Orange juice: orange juice
Grapefruit juice: grapefruit juice
Clam juice: clam juice
Apple juice: apple juice
Apple cider: apple cider
Pineapple juice: pineapple juice
Cranberry juice: cranberry juice
Pomegranate juice: pomegranate juice
Tomato juice: tomato juice
Coconut water: coconut water
Coffee: coffee, black coffee, hot coffee
Instant coffee: instant coffee, instant coffee granule, instant coffee powder
Cold brew coffee: cold brew, cold brew coffee, cold brew coffee concentrate
Espresso: espresso, hot espresso
Black tea: black tea
Matcha: matcha, matcha powder
Club soda: club soda, soda water, sparkling water
Seltzer: seltzer, seltzer water
Cola: cola, coke, coca cola
Ginger ale: ginger ale
Ginger beer: ginger beer
`,
  Tap: `
Water: water, hot water, ice water, tap water, filtered water, pasta water, pasta cooking water
Ice: ice, crushed ice
`,
};

/**
 * Sold both fresh and dried, and recipes often don't say which. The fresh
 * food and its wordings, then the dried one.
 */
export const HERBS = `
Basil: basil, sweet basil = Dried basil
Parsley: parsley, flat leaf parsley, italian parsley, curly parsley = Dried parsley
Cilantro: coriander = Ground coriander
Dill: dill = Dried dill
Mint: mint = Dried mint
Tarragon: tarragon = Dried tarragon
Marjoram: marjoram = Dried marjoram
Oregano: oregano, mexican oregano = Dried oregano
Thyme: thyme, lemon thyme = Dried thyme
Rosemary: rosemary = Dried rosemary
Sage: sage = Dried sage
Ginger: ginger, ginger root, root ginger = Ground ginger
`;
