import type { GetStaticPaths, GetStaticProps } from "next";

import type { SharedRecipe } from "src/clientToServer/fetch/community";
import { readRecipeText } from "src/recipeReader";
import { readShared } from "src/server/community";
import { countOf } from "src/utils/countOf";
import { getDb } from "src/utils/db";

import {
  RecipeMeta,
  type RecipeSummary,
} from "../../components/SharedRecipe/RecipeMeta";
import { SharedRecipePage } from "../../components/SharedRecipe/SharedRecipePage";

type Props = { recipe: SharedRecipe; summary: RecipeSummary };

/**
 * A shared recipe for someone arriving from a link or a search, built ahead of
 * the visit. Inside the app the same page opens at /community/[id], which has
 * no server step to wait for.
 */
export default function PublicRecipe({ recipe, summary }: Props) {
  return (
    <>
      <RecipeMeta recipe={recipe} summary={summary} />
      <SharedRecipePage shared={recipe} />
    </>
  );
}

export const getStaticPaths: GetStaticPaths = () => ({
  paths: [],
  fallback: "blocking",
});

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  const id = String(params?.id);
  const recipe = /^[a-f\d]{24}$/.test(id)
    ? await readShared(await getDb(), id)
    : null;
  if (!recipe) {
    return { notFound: true, revalidate: 60 };
  }
  const { ingredients, steps } = readRecipeText(recipe.data);
  const facts = [
    ingredients.length > 0 && countOf(ingredients.length, "ingredient"),
    steps.length > 0 && countOf(steps.length, "step"),
  ].filter(Boolean);
  const by = recipe.creatorName ? ` by ${recipe.creatorName}` : "";
  const props: Props = {
    recipe: {
      ...recipe,
      createdAt: new Date(recipe.createdAt).toISOString(),
      canFeature: false,
    },
    summary: {
      description: [`${recipe.title}${by}.`, facts.join(", ")]
        .filter(Boolean)
        .join(" "),
      ingredients: ingredients.map(({ text }) => text),
      steps: steps.map(({ text }) => text),
    },
  };
  return {
    // Dates and missing fields, as the API would send them.
    props: JSON.parse(JSON.stringify(props)) as Props,
    // Edits rebuild it at once; this is for ratings and views.
    revalidate: 60 * 60,
  };
};
