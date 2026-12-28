import { dishEmoji } from "./dishEmoji";

it.each([
  ["Brown Butter Sea Salt Chocolate Chunk Cookies", "🍪"],
  ["Jelly Doughnut Cupcakes", "🧁"],
  ["Sticky Chicken with Rice", "🍗"],
  ["Butter Chicken Recipe (Murgh Makhani)", "🍗"],
  ["Beef and Cabbage Stir Fry", undefined],
  ["Crab Cakes", undefined],
  ["Pie Crust", undefined],
  ["Pizza Dough", undefined],
  ["Grandma's Tuesday", undefined],
])("%s is %s", (title, emoji) => {
  expect(dishEmoji(title)).toBe(emoji);
});
