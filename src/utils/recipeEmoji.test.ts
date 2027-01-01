import { asPicked, dishEmoji, withDishEmoji } from "./recipeEmoji";

it.each([
  ["Chicken", "🍗"],
  ["Brown Butter Sea Salt Chocolate Chunk Cookies", "🍪"],
  ["Ginger Peanut Chicken Noodle Soup", "🥣"],
  ["Beef and Cabbage Stir Fry", "🥩"],
  ["Sticky Chicken with Rice", "🍗"],
  ["Turkey Chili", "🍲"],
  ["Canned chili and potatoes", "🍲"],
  ["Sweet Chili Shrimp", "🦐"],
  ["Nut-Free Granola", "🥣"],
  ["Crème Brûlée", "🍮"],
  ["Roasted Potatoes (with Feta)", "🥔"],
  ["Grandma's Tuesday", undefined],
])("%s is %s", (title, emoji) => {
  expect(dishEmoji(title)).toBe(emoji);
});

it("leaves an emoji the cook picked alone, even a default one", () => {
  const title = "Chicken";
  expect(withDishEmoji({ title, emoji: "🍲" }).emoji).toBe("🍗");
  expect(withDishEmoji({ title, emoji: "🎄" }).emoji).toBe("🎄");
  const picked = asPicked("🍲");
  expect(withDishEmoji({ title, emoji: picked }).emoji).toBe(picked);
});
