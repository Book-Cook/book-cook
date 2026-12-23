import { memo, startTransition, useEffect, useState } from "react";

import { RecipeHeader } from "./RecipeHeader";
import styles from "./RecipeView.module.css";
import type { RecipeViewProps } from "./RecipeView.types";
import { loadTextEditor } from "../TextEditor/loadTextEditor";
import { MarkdownPreview } from "../TextEditor/MarkdownPreview";
import type { TextEditorProps } from "../TextEditor/TextEditor.types";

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

/**
 * Shows the recipe text at once, then swaps in the editor. Even when the editor
 * is already downloaded, building it takes longer than a tap should.
 */
const RecipeBody = (props: TextEditorProps) => {
  const [Editor, setEditor] = useState<React.FC<TextEditorProps> | null>(null);

  useEffect(() => {
    let active = true;
    loadTextEditor().then(
      (loaded) => {
        if (active) {
          startTransition(() => setEditor(() => loaded));
        }
      },
      // The recipe stays readable; it just cannot be edited.
      (error) => console.error("Failed to load the editor:", error),
    );
    return () => {
      active = false;
    };
  }, []);

  return Editor ? <Editor {...props} /> : <MarkdownPreview text={props.text} />;
};

// Memoised so title keystrokes, which re-render the page's top bar, never
// re-render the editor.
export const RecipeView = memo(function RecipeView({
  recipe,
  recipeId,
  editorRef,
  onEditorReady,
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
        onTitleSubmit={() => editorRef.current?.focusStart()}
        {...editHandlers}
      />
      <div className={styles.content}>
        <RecipeBody
          text={normalizeData(recipe.data ?? "")}
          onChange={onContentChange}
          editorRef={editorRef}
          onReady={onEditorReady}
        />
      </div>
    </section>
  );
});
