import { splitCookbook } from "./splitCookbook";

it("splits a cookbook into recipes, keeping ones that share a name", () => {
  const file = [
    "Preface",
    "# Roman Fry",
    "",
    "## Steps",
    "",
    "### Sauce",
    "Fry.",
    "# Empty",
    "# Roman Fry",
    "Fry again. #1",
  ].join("\r\n");

  expect(splitCookbook(file)).toEqual([
    { title: "Roman Fry", data: "# Steps\n\n## Sauce\nFry." },
    { title: "Roman Fry (2)", data: "Fry again. #1" },
  ]);
});
