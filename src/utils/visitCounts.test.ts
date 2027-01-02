import { withoutDetails } from "./visitCounts";

it.each([
  ["/community?search=secret+cake", "/community"],
  ["/r/moms-pie-6b32c3166c2b1874686ff2c4", "/r/[id]"],
  ["/recipes/6b32c3166c2b1874686ff2c4?cook=1#step", "/recipes/[id]"],
  ["/import?url=https://example.com/pie", "/import"],
])("counts %s as %s", (from, to) => {
  const origin = "https://book-cook.vercel.app";
  expect(withoutDetails({ type: "pageview", url: origin + from })).toEqual({
    type: "pageview",
    url: origin + to,
  });
});
