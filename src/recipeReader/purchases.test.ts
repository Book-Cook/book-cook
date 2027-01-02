import {
  daysKept,
  placeFor,
  purchasesIn,
  purchaseTyped,
  totalToBuy,
} from "./index";

const buy = (...lines: string[]): string[] => {
  const found = lines.flatMap(purchasesIn);
  return [...new Set(found.map(({ key }) => key))].map((key) => {
    const same = found.filter((one) => one.key === key);
    const needs = same.map(({ amounts }) => ({ amounts, factor: 1 }));
    return `${same[0].name}: ${totalToBuy(needs)}`;
  });
};

it.each([
  [["2 eggs", "1 large egg, beaten"], ["Eggs: 3"]],
  [["½ onion", "½ yellow onion"], ["Onions: 1"]],
  [["2 garlic cloves", "3 cloves garlic, minced"], ["Garlic: 5 cloves"]],
  [["1 head garlic", "2 cloves garlic"], ["Garlic: 1 head + 2 cloves"]],
  [["227g (1 cup) unsalted butter", "2 tbsp butter"], ["Butter: 1⅛ cups"]],
  [["500g flour", "8 oz flour"], ["All-purpose flour: 727g"]],
  [["600g carrots", "600g carrots"], ["Carrots: 1.2kg"]],
  [["1 cup plus 2 tbsp milk"], ["Milk: 1⅛ cups"]],
  [["2 (400g) cans chickpeas"], ["Chickpeas: 2 cans"]],
  [["1 28-oz can crushed tomatoes"], ["Crushed tomatoes: 1 can"]],
  [["4 tsp honey"], ["Honey: 4 tsp"]],
  [["2 tbsp lemon juice", "zest of 1 lemon"], ["Lemons: 2"]],
  [["Salt and pepper, to taste"], ["Salt: ", "Black pepper: "]],
  [["1 cup cashew cream, chilled"], ["Cashew cream: 1 cup"]],
  [["kimichi, cilantro and lime, to serve"], ["Kimichi, cilantro and lime: "]],
  [["For the sauce:"], []],
  [["2 cups leftover rice"], ["Rice: 2 cups"]],
  [["1 or 2 garlic cloves"], ["Garlic: 2 cloves"]],
  [["2 dozen littleneck clams"], ["Clams: 24"]],
  [["165 grams (3 large) eggs"], ["Eggs: 3"]],
  [["¾ cup fresh or frozen peas"], ["Peas: ¾ cup"]],
  [["2 tsp light or dark brown sugar"], ["Brown sugar: 2 tsp"]],
])("%j is %j", (lines, bought) => expect(buy(...lines)).toEqual(bought));

it("keeps what someone typed, in the aisle it belongs to", () => {
  expect(purchaseTyped("paper towels")).toMatchObject({
    name: "Paper towels",
    aisle: "Other",
  });
  expect(purchaseTyped("2 fresh eggs")).toMatchObject({
    key: "Eggs",
    aisle: "Dairy & eggs",
  });
  expect(purchaseTyped("3 apricots").key).toBe("Apricots");
});

it.each([
  ["Udon noodles", "Freezer"],
  ["Oyster sauce", "Fridge"],
  ["Frozen peas", "Freezer"],
  ["Canned corn", "Cupboard"],
  ["Milk", "Fridge"],
  ["Onions", "Cupboard"],
])("keeps %s in the %s", (name, place) => expect(placeFor(name)).toBe(place));

it.each([
  ["½ cup leftover hot noodle water", "Tap"],
  ["1 cup starchy pasta cooking water", "Tap"],
  ["¼ cup pasta water, reserved", "Tap"],
  ["reserved marinade", "Tap"],
  ["2 tbsp reserved bacon grease", "Tap"],
  ["1 cup cooking liquid from the beans", "Tap"],
  ["pan drippings", "Tap"],
  ["1 cup coconut water", "Drinks"],
  ["1 tsp rose water", "Baking"],
  ["1 tsp orange blossom water", "Other"],
  ["½ tbsp salt (for pasta water)", "Spices"],
  ["8 oz feta in brine", "Dairy & eggs"],
])("%s: %s", (line, aisle) => expect(purchasesIn(line)[0].aisle).toBe(aisle));

it.each([
  ["Chicken thighs", "Fridge", 1],
  ["Chicken thighs", "Freezer", 270],
  ["Frozen peas", "Freezer", 240],
  ["Leftover curry", "Fridge", 3],
  ["Canned corn", "Fridge", undefined],
  ["Salt", "Cupboard", undefined],
] as const)("%s in the %s keeps %s days", (name, place, days) =>
  expect(daysKept(name, place)).toBe(days),
);
