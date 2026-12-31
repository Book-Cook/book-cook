import type { GetStaticPaths, GetStaticProps } from "next";

import type { SharedRecipe } from "src/clientToServer/fetch/community";
import { readRecipeText, recipeFacts } from "src/recipeReader";
import { readShared } from "src/server/community";
import { countOf } from "src/utils/countOf";
import { getDb } from "src/utils/db";

import {
  RecipeMeta,
  type RecipeSummary,
} from "../../components/SharedRecipe/RecipeMeta";
import { SharedRecipePage } from "../../components/SharedRecipe/SharedRecipePage";

/** About as much as Google shows. */
const MAX_DESCRIPTION = 155;

const shorten = (text: string): string =>
  text.length > MAX_DESCRIPTION
    ? `${text.slice(0, MAX_DESCRIPTION).replace(/[\s,;:.]+\S*$/, "")}…`
    : text;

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
  const about = recipeFacts(recipe.data);
  const counts = [
    ingredients.length > 0 && countOf(ingredients.length, "ingredient"),
    steps.length > 0 && countOf(steps.length, "step"),
  ].filter(Boolean);
  const by = recipe.creatorName ? ` by ${recipe.creatorName}` : "";
  const props: Props = {
    recipe: {
      ...recipe,
      createdAt: new Date(recipe.createdAt).toISOString(),
      editedAt: recipe.editedAt && new Date(recipe.editedAt).toISOString(),
      canFeature: false,
    },
    summary: {
      description: about.intro
        ? shorten(about.intro)
        : [`How to make ${recipe.title}${by}.`, counts.join(", ")]
            .filter(Boolean)
            .join(" "),
      ingredients: ingredients.map(({ text }) => text),
      steps: steps.map(({ title, text }) => ({ name: title, text })),
      facts: about,
    },
  };
  return {
    // Dates and missing fields, as the API would send them.
    props: JSON.parse(JSON.stringify(props)) as Props,
    // Edits rebuild it at once; this is for ratings and views.
    revalidate: 60 * 60,
  };
};
