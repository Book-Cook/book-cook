import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { RecipeHeader } from "./RecipeHeader";
import type { RecipeHeaderHandle } from "./RecipeHeader/RecipeHeader.types";
import styles from "./RecipeView.module.css";
import type { RecipeViewProps } from "./RecipeView.types";
import { loadTextEditor } from "../TextEditor/loadTextEditor";
import { MarkdownPreview } from "../TextEditor/MarkdownPreview";
import type {
  TakeRecipeName,
  TextEditorProps,
} from "../TextEditor/TextEditor.types";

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

/** A clipboard is only readable during its own event. */
const copyClipboard = (clipboard: DataTransfer): DataTransfer => {
  const copy = new DataTransfer();
  for (const type of ["text/plain", "text/html"]) {
    const text = clipboard.getData(type);
    if (text) {
      copy.setData(type, text);
    }
  }
  return copy;
};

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
  const headerRef = useRef<RecipeHeaderHandle>(null);
  const takeRecipeName = useCallback<TakeRecipeName>(
    (name) =>
      headerRef.current?.takeRecipeName(name) ?? {
        isTitle: false,
        release: () => undefined,
      },
    [],
  );
  // A recipe pasted before the editor has loaded waits for it.
  const waitingPaste = useRef<DataTransfer | null>(null);
  const onRecipePaste = (clipboard: DataTransfer): boolean => {
    const copy = copyClipboard(clipboard);
    if (editorRef.current) {
      return editorRef.current.pasteIntoEmpty(copy);
    }
    if (recipe.data?.trim()) {
      return false;
    }
    waitingPaste.current = copy;
    return true;
  };
  const onReady = useCallback(() => {
    onEditorReady();
    // After the rest of the editor has started, or the change goes unnoticed.
    setTimeout(() => {
      if (waitingPaste.current) {
        editorRef.current?.pasteIntoEmpty(waitingPaste.current);
        waitingPaste.current = null;
      }
    });
  }, [editorRef, onEditorReady]);

  return (
    <section className={styles.container}>
      <RecipeHeader
        ref={headerRef}
        recipe={recipe}
        recipeId={recipeId}
        onCook={onCook}
        onPlan={onPlan}
        onTitleSubmit={() => editorRef.current?.focusStart()}
        onRecipePaste={onRecipePaste}
        {...editHandlers}
      />
      <div className={styles.content}>
        <RecipeBody
          text={normalizeData(recipe.data ?? "")}
          onChange={onContentChange}
          editorRef={editorRef}
          onReady={onReady}
          takeRecipeName={takeRecipeName}
        />
      </div>
    </section>
  );
});
