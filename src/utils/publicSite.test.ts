import { publicRecipePath } from "./publicSite";

it.each([
  ["Crème Brûlée & Mom's Berries", "/r/creme-brulee-moms-berries-1"],
  [
    "Miso-Glazed Eggplant Steaks with Crispy Rice and Sesame-Scallion Oil",
    "/r/miso-glazed-eggplant-steaks-with-crispy-rice-and-sesame-1",
  ],
  ["麻婆豆腐", "/r/1"],
])("names the link to %s", (title, path) => {
  expect(publicRecipePath("1", title)).toBe(path);
});
