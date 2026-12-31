import type { GetServerSideProps } from "next";

import { recipesIn, SHAREABLE } from "src/server/shelves";
import { getDb } from "src/utils/db";
import { publicRecipeUrl, SITE_URL } from "src/utils/publicSite";

/** The most one sitemap may list. */
const MAX_URLS = 50_000;

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const recipes = await recipesIn(await getDb())
    .find({ isPublic: true, ...SHAREABLE }, { projection: { _id: 1 } })
    .sort({ _id: -1 })
    .limit(MAX_URLS - 1)
    .toArray();
  const urls = [
    SITE_URL,
    ...recipes.map(({ _id }) => publicRecipeUrl(_id.toString())),
  ];
  res.setHeader("Content-Type", "application/xml");
  res.setHeader("Cache-Control", "public, s-maxage=3600");
  res.end(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `<url><loc>${url}</loc></url>`).join("\n")}
</urlset>`,
  );
  return { props: {} };
};

export default function Sitemap() {
  return null;
}
