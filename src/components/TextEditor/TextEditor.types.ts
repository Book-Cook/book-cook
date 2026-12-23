import type { MutableRefObject } from "react";

/**
 * What the recipe page needs from the editor. It hides Lexical so the page can
 * render before Lexical has downloaded.
 */
export type RecipeEditorHandle = {
  getMarkdown: () => string;
  focusStart: () => void;
};

export type TextEditorProps = {
  /** Initial markdown; later changes are ignored. */
  text: string;
  viewingMode?: "editor" | "viewer";
  /** Called after each content edit (not selection changes). */
  onChange?: () => void;
  editorRef?: MutableRefObject<RecipeEditorHandle | null>;
  /** Called once `editorRef` is set and holds the loaded document. */
  onReady?: () => void;
};
