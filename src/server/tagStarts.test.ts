import { startsOf } from "./tagStarts";

test("a tag is found from any of its words on", () => {
  expect(startsOf("Jalapeño-beef pie")).toEqual(
    expect.arrayContaining(["ja", "jalapeno", "jalapeno bee", "beef p", "pie"]),
  );
  expect(startsOf("beef pie")).not.toContain("eef");
});
