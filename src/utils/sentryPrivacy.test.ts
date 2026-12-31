import { withoutPrivateData } from "./sentryPrivacy";

it("reports what broke without the cook's data", () => {
  const report = withoutPrivateData({
    type: undefined,
    exception: {
      values: [
        {
          type: "MongoServerError",
          value:
            'E11000 duplicate key { email: "agnes@example.com" } for bob@example.com',
        },
      ],
    },
    extra: { arguments: ["Gran's secret stew"] },
    breadcrumbs: [
      { category: "console", message: "Gran's secret stew" },
      { category: "navigation" },
    ],
  });

  expect(report.exception?.values?.[0].value).toBe(
    'E11000 duplicate key { email: "…" } for [email]',
  );
  expect(report.breadcrumbs).toEqual([{ category: "navigation" }]);
  expect(JSON.stringify(report)).not.toMatch(/agnes|bob@|stew/);
});
