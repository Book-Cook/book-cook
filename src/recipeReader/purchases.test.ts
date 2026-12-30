import { placeFor, purchasesIn, purchaseTyped, totalToBuy } from "./index";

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
