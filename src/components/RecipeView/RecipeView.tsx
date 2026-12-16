import { memo } from "react";

import { RecipeHeader } from "./RecipeHeader";
import styles from "./RecipeView.module.css";
import type { RecipeViewProps } from "./RecipeView.types";
import { TextEditor } from "../TextEditor";

/** Strip legacy HTML content so it doesn't render as raw tags in the editor. */
function normalizeData(data: string): string {
  if (!data?.includes("<")) {
    return data;
  }
  return data
    .replace(/<\/p>\s*<p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

// Memoised so title keystrokes, which re-render the page's top bar, never
// re-render the editor.
export const RecipeView = memo(function RecipeView({
  recipe,
  recipeId,
  editorRef,
  onContentChange,
  onCook,
  onPlan,
  ...editHandlers
}: RecipeViewProps) {
  return (
    <section className={styles.container}>
      <RecipeHeader
        recipe={recipe}
        recipeId={recipeId}
        onCook={onCook}
        onPlan={onPlan}
        onTitleSubmit={() =>
          editorRef.current?.focus(undefined, { defaultSelection: "rootStart" })
        }
        {...editHandlers}
      />
      <div className={styles.content}>
        <TextEditor
          text={normalizeData(recipe.data ?? "")}
          onChange={onContentChange}
          editorRef={editorRef}
        />
      </div>
    </section>
  );
});
