import type { GetServerSideProps } from "next";

import { recipesIn, SHAREABLE } from "src/server/shelves";
import { getDb } from "src/utils/db";
import { publicRecipeUrl, SITE_URL } from "src/utils/publicSite";

/** The most one sitemap may list. */
const MAX_URLS = 50_000;

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const recipes = await recipesIn(await getDb())
    .find(
      { isPublic: true, ...SHAREABLE },
      { projection: { title: 1, publishedAt: 1, editedAt: 1 } },
    )
    .sort({ _id: -1 })
    .limit(MAX_URLS - 2)
    .toArray();
  const urls = [
    `<url><loc>${SITE_URL}</loc></url>`,
    `<url><loc>${SITE_URL}/community</loc></url>`,
    ...recipes.map(({ _id, title, publishedAt, editedAt }) => {
      const changed = Math.max(
        ...[_id.getTimestamp(), publishedAt, editedAt].map((date) =>
          date ? new Date(date).getTime() : 0,
        ),
      );
      return `<url><loc>${publicRecipeUrl(_id.toString(), title)}</loc><lastmod>${new Date(changed).toISOString()}</lastmod></url>`;
    }),
  ];
  res.setHeader("Content-Type", "application/xml");
  res.setHeader("Cache-Control", "public, s-maxage=3600");
  res.end(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`,
  );
  return { props: {} };
};

export default function Sitemap() {
  return null;
}
