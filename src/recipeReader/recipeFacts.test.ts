import { recipeFacts } from ".";

describe("recipeFacts", () => {
  it("reads servings and times written on one line", () => {
    expect(
      recipeFacts(
        "Yield: 4 servings | Prep: 5 mins | Cook: 25 mins\n\n# Ingredients\n\n- 4 chicken thighs\n- 1 tsp oil\n\n# Steps\n\n1. Fry the chicken for 20 minutes.",
      ),
    ).toEqual({ servings: "4", prepSeconds: 300, cookSeconds: 1500 });
  });

  it("reads an introduction, and servings from a heading", () => {
    expect(
      recipeFacts(
        "*A gently spiced three-bean chili with fava beans.*\n\n### Ingredients (serves 2)\n\n- pinto beans: 120 g\n- cumin: 2 g\n\n### Method\n\n1. Simmer the beans for 20 min.",
      ),
    ).toEqual({
      intro: "A gently spiced three-bean chili with fava beans.",
      servings: "2",
    });
  });

  it("reads servings from plain text", () => {
    expect(
      recipeFacts(
        "Ingredients (Serves exactly 2)\n\n- Mirin: 20g\n- Soy sauce: 10g\n\nMethod\n\n1. Whisk the mirin with soy sauce.",
      ).servings,
    ).toBe("2");
  });
});
