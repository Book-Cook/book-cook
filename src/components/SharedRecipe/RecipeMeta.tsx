import Head from "next/head";

import type { SharedRecipe } from "src/clientToServer/fetch/community";
import { publicRecipeUrl, SITE_URL } from "src/utils/publicSite";

export type RecipeSummary = {
  description: string;
  ingredients: string[];
  steps: string[];
};

/** What Google and link previews read about a shared recipe. */
export const RecipeMeta = ({
  recipe,
  summary: { description, ingredients, steps },
}: {
  recipe: SharedRecipe;
  summary: RecipeSummary;
}) => {
  const { _id, title, imageURL, creatorName, createdAt, tags, stars, basedOn } =
    recipe;
  const url = publicRecipeUrl(_id);
  const image = imageURL || `${SITE_URL}/api/og/${_id}`;
  const structured = {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: title,
    description,
    image: [image],
    url,
    datePublished: createdAt,
    keywords: tags.join(", ") || undefined,
    author: creatorName && { "@type": "Person", name: creatorName },
    isBasedOn: basedOn?.id && publicRecipeUrl(basedOn.id),
    recipeIngredient: ingredients,
    recipeInstructions: steps.map((text) => ({ "@type": "HowToStep", text })),
    aggregateRating: stars && {
      "@type": "AggregateRating",
      ratingValue: Number(stars.average.toFixed(1)),
      ratingCount: stars.count,
    },
  };
  return (
    <Head>
      <link key="canonical" rel="canonical" href={url} />
      <meta key="description" name="description" content={description} />
      <meta key="og:type" property="og:type" content="article" />
      <meta key="og:url" property="og:url" content={url} />
      <meta key="og:title" property="og:title" content={title} />
      <meta
        key="og:description"
        property="og:description"
        content={description}
      />
      <meta key="og:image" property="og:image" content={image} />
      <meta
        key="twitter:card"
        name="twitter:card"
        content="summary_large_image"
      />
      <script
        key="recipe"
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{
          // Keeps a recipe's own text from closing the script.
          __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
        }}
      />
    </Head>
  );
};
