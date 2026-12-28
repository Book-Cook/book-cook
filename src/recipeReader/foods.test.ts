import { FOODS, HERBS } from "./foodList";
import { foodsIn } from "./index";

describe("foodsIn", () => {
  it.each([
    ["227g (1 cup) unsalted butter", "Butter"],
    ["1 large egg + 1 large egg yolk, room temperature", "Eggs"],
    ["2 lbs. carrots", "Carrots"],
    ["1 cup plus 2 tablespoons milk", "Milk"],
    ["1/2 medium red pepper", "Red bell peppers"],
    ["1 tsp pepper", "Black pepper"],
    ["Juice of 1 lemon", "Lemons"],
    ["2 cups chicken or vegetable broth", "Chicken broth"],
    ["1 cup vanilla or plain Greek yogurt", "Greek yogurt"],
    ["1 tsp thyme", "Dried thyme"],
    ["3 sprigs thyme", "Thyme"],
    ["1 cup frozen spinach", "Frozen spinach"],
    ["Salt and pepper, to taste", "Salt, Black pepper"],
    [
      "Sea salt, black pepper & garlic powder",
      "Sea salt, Black pepper, Garlic powder",
    ],
  ])("reads %s", (line, names) => {
    expect(
      foodsIn(line)
        .map(({ name }) => name)
        .join(", "),
    ).toBe(names);
  });

  it.each([
    "1 cup cashew cream",
    "2 tbsp basil",
    "gobo and carrots",
    "For the sauce:",
  ])("says nothing when unsure: %s", (line) =>
    expect(foodsIn(line)).toEqual([]),
  );

  it("gives each wording to one food", () => {
    const wordings = [...Object.values(FOODS), HERBS]
      .flatMap((list) => list.trim().split("\n"))
      .flatMap((line) => line.split(":")[1].split("=")[0].split(","))
      .map((wording) => wording.trim());
    expect(wordings.filter((w, at) => wordings.indexOf(w) !== at)).toEqual([]);
  });
});
